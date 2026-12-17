import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_DELAY_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const SESSION_COOKIE = "estatehub_session";
const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;
const REMEMBERED_SESSION_DURATION_MS = 30 * SESSION_DURATION_MS;

function hashOtp(otp, secret) {
  return createHmac("sha256", secret).update(otp).digest();
}

function passwordsMatch(input, expected) {
  const inputBuffer = Buffer.from(input);
  const expectedBuffer = Buffer.from(expected);
  return inputBuffer.length === expectedBuffer.length &&
    timingSafeEqual(inputBuffer, expectedBuffer);
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

export function createApp({
  userStore,
  mailer,
  otpSecret,
  sessionSecret,
  adminEmail,
  adminPassword,
  propertyStore,
  hashPassword,
  comparePassword,
  clientOrigin = "http://localhost:3000",
  now = Date.now,
  makeOtp = () => String(randomInt(0, 1_000_000)).padStart(6, "0"),
}) {
  if (!userStore || !mailer || !otpSecret || !sessionSecret || !adminEmail || !adminPassword ||
      !propertyStore || !hashPassword || !comparePassword) {
    throw new Error("Missing required authentication service dependencies.");
  }

  const app = express();
  app.use(cors({ origin: clientOrigin, credentials: true }));
  app.use(express.json({ limit: "10kb" }));
  app.use(cookieParser());

  const signupLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many signup attempts. Please try again later." },
  });
  const verifyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many verification attempts. Please try again later." },
  });
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many login attempts. Please try again later." },
  });

  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };

  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.post("/api/auth/login", loginLimiter, async (request, response) => {
    const email = typeof request.body.email === "string"
      ? request.body.email.trim().toLowerCase()
      : "";
    const password = typeof request.body.password === "string"
      ? request.body.password
      : "";

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !password ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return response.status(400).json({ error: "Enter a valid email and password." });
    }

    const isAdmin = email === adminEmail.trim().toLowerCase();
    if (isAdmin) {
      if (!passwordsMatch(password, adminPassword)) {
        return response.status(401).json({ error: "Invalid email or password." });
      }

      const rememberMe = request.body.rememberMe === true;
      const sessionDuration = rememberMe
        ? REMEMBERED_SESSION_DURATION_MS
        : SESSION_DURATION_MS;
      const token = jwt.sign(
        { email, role: "admin" },
        sessionSecret,
        {
          subject: "admin",
          issuer: "estatehub",
          expiresIn: Math.floor(sessionDuration / 1000),
        }
      );
      const sessionCookieOptions = rememberMe
        ? { ...cookieOptions, maxAge: sessionDuration }
        : cookieOptions;

      response.cookie(SESSION_COOKIE, token, sessionCookieOptions);
      return response.json({
        message: "Login successful.",
        user: {
          id: "admin",
          name: "EstateHub Admin",
          email,
          role: "admin",
        },
      });
    }

    const user = await userStore.findCredentialsByEmail(email);
    if (!user || !(await comparePassword(password, user.passwordHash))) {
      return response.status(401).json({ error: "Invalid email or password." });
    }

    const rememberMe = request.body.rememberMe === true;
    const sessionDuration = rememberMe
      ? REMEMBERED_SESSION_DURATION_MS
      : SESSION_DURATION_MS;
    const token = jwt.sign(
      { email: user.email, role: "user" },
      sessionSecret,
      {
        subject: String(user.id),
        issuer: "estatehub",
        expiresIn: Math.floor(sessionDuration / 1000),
      }
    );
    const sessionCookieOptions = rememberMe
      ? { ...cookieOptions, maxAge: sessionDuration }
      : cookieOptions;

    response.cookie(SESSION_COOKIE, token, sessionCookieOptions);
    return response.json({
      message: "Login successful.",
      user: { id: user.id, name: user.name, email: user.email, role: "user" },
    });
  });

  app.get("/api/auth/me", async (request, response) => {
    const token = request.cookies[SESSION_COOKIE];
    if (!token) {
      return response.status(401).json({ error: "Authentication required." });
    }

    try {
      const session = jwt.verify(token, sessionSecret, { issuer: "estatehub" });
      const userId = session.sub;
      if (typeof userId !== "string" || !userId) {
        throw new jwt.JsonWebTokenError("Invalid session subject.");
      }

      if (session.role === "admin" && userId === "admin" &&
          session.email === adminEmail.trim().toLowerCase()) {
        return response.json({
          user: {
            id: "admin",
            name: "EstateHub Admin",
            email: session.email,
            role: "admin",
          },
        });
      }

      const user = await userStore.findById(userId);
      if (!user) {
        response.clearCookie(SESSION_COOKIE, cookieOptions);
        return response.status(401).json({ error: "Authentication required." });
      }

      return response.json({
        user: {
          ...user,
          role: session.role === "admin" && user.email === adminEmail.trim().toLowerCase()
            ? "admin"
            : "user",
        },
      });
    } catch (error) {
      if (!(error instanceof jwt.JsonWebTokenError)) {
        throw error;
      }
      response.clearCookie(SESSION_COOKIE, cookieOptions);
      return response.status(401).json({ error: "Authentication required." });
    }
  });

  app.post("/api/auth/logout", (_request, response) => {
    response.clearCookie(SESSION_COOKIE, cookieOptions);
    return response.json({ message: "Logged out." });
  });

  app.get("/api/properties", async (_request, response) => {
    return response.json({ properties: await propertyStore.list() });
  });

  async function requireAdmin(request, response, next) {
    const token = request.cookies[SESSION_COOKIE];
    if (!token) {
      return response.status(401).json({ error: "Admin authentication required." });
    }
    try {
      const session = jwt.verify(token, sessionSecret, { issuer: "estatehub" });
      if (session.role !== "admin" ||
          session.email !== adminEmail.trim().toLowerCase()) {
        return response.status(403).json({ error: "Admin access required." });
      }
      next();
    } catch {
      return response.status(401).json({ error: "Admin authentication required." });
    }
  }

  app.post("/api/admin/properties", requireAdmin, async (request, response) => {
    const property = request.body;
    if (!property.title || !property.location || !property.image) {
      return response.status(400).json({ error: "Title, location, and image are required." });
    }
    const saved = {
      ...property,
      id: Number(property.id) || Date.now(),
      price: Number(property.price),
      bedrooms: Number(property.bedrooms),
      bathrooms: Number(property.bathrooms),
      area: Number(property.area),
    };
    await propertyStore.save(saved);
    return response.json({ property: saved });
  });

  app.delete("/api/admin/properties/:id", requireAdmin, async (request, response) => {
    await propertyStore.remove(Number(request.params.id));
    return response.json({ message: "Property deleted." });
  });

  app.post("/api/auth/signup", signupLimiter, async (request, response) => {
    const name = typeof request.body.name === "string" ? request.body.name.trim() : "";
    const email = typeof request.body.email === "string"
      ? request.body.email.trim().toLowerCase()
      : "";
    const password = typeof request.body.password === "string"
      ? request.body.password
      : "";

    if (!name || name.length > 100) {
      return response.status(400).json({ error: "Enter a name between 1 and 100 characters." });
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return response.status(400).json({ error: "Enter a valid email address." });
    }
    if (
      password.length < 8 ||
      password.length > 128 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return response.status(400).json({
        error: "Password must be at least 8 characters and no more than 72 UTF-8 bytes.",
      });
    }
    if (await userStore.findByEmail(email)) {
      return response.status(409).json({ error: "An account with this email already exists." });
    }

    const existing = await userStore.findPendingSignup(email);
    if (existing && existing.expiresAt > now() && existing.resendAt > now()) {
      return response.status(429).json({ error: "Please wait before requesting another code." });
    }

    const passwordHash = await hashPassword(password);
    const otp = makeOtp();
    const pending = {
      name,
      email,
      passwordHash,
      otpHash: hashOtp(otp, otpSecret),
      expiresAt: now() + OTP_TTL_MS,
      resendAt: now() + RESEND_DELAY_MS,
      attempts: 0,
    };
    await userStore.savePendingSignup(pending);

    try {
      await mailer.sendMail({
        to: email,
        subject: "Your EstateHub verification code",
        text: `Hello ${name}, your EstateHub verification code is ${otp}. It expires in 10 minutes.`,
        html: `<p>Hello ${escapeHtml(name)},</p><p>Your EstateHub verification code is <strong>${otp}</strong>.</p><p>It expires in 10 minutes.</p>`,
      });
    } catch (error) {
      await userStore.deletePendingSignup(email, pending.otpHash);
      console.error("Could not send signup verification email:", error);
      return response.status(503).json({ error: "Could not send the verification email. Please try again later." });
    }

    return response.status(202).json({ message: "Verification code sent." });
  });

  app.post("/api/auth/verify-otp", verifyLimiter, async (request, response) => {
    const email = typeof request.body.email === "string"
      ? request.body.email.trim().toLowerCase()
      : "";
    const otp = typeof request.body.otp === "string" ? request.body.otp : "";
    const pending = await userStore.findPendingSignup(email);

    if (!pending) {
      return response.status(400).json({ error: "Request a new verification code first." });
    }
    if (pending.expiresAt <= now()) {
      await userStore.deletePendingSignup(email);
      return response.status(410).json({ error: "The verification code expired. Please request a new one." });
    }
    if (!/^\d{6}$/.test(otp)) {
      return response.status(400).json({ error: "Enter the 6-digit verification code." });
    }
    if (pending.attempts >= MAX_OTP_ATTEMPTS) {
      await userStore.deletePendingSignup(email);
      return response.status(429).json({ error: "Too many incorrect attempts. Request a new code." });
    }

    if (!timingSafeEqual(hashOtp(otp, otpSecret), pending.otpHash)) {
      const attemptsBeforeIncrement = Number(pending.attempts);
      const updated = await userStore.incrementPendingSignupAttempts(email);
      if (!updated) {
        return response.status(400).json({ error: "Request a new verification code first." });
      }
      if (attemptsBeforeIncrement + 1 >= MAX_OTP_ATTEMPTS) {
        await userStore.deletePendingSignup(email, pending.otpHash);
        return response.status(429).json({ error: "Too many incorrect attempts. Request a new code." });
      }
      return response.status(400).json({ error: "That verification code is incorrect." });
    }

    try {
      await userStore.create({
        name: pending.name,
        email: pending.email,
        passwordHash: pending.passwordHash,
      });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY" || error.code === 11000) {
        await userStore.deletePendingSignup(email, pending.otpHash);
        return response.status(409).json({ error: "An account with this email already exists." });
      }
      throw error;
    }

    await userStore.deletePendingSignup(email, pending.otpHash);
    return response.status(201).json({ message: "Email verified and account created." });
  });

  app.use((error, _request, response, _next) => {
    console.error("Unhandled backend error:", error);
    response.status(500).json({ error: "An unexpected server error occurred." });
  });

  return app;
}
