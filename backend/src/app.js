import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import multer from "multer";

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_DELAY_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const MAX_PROPERTY_IMAGE_SIZE = 10 * 1024 * 1024;
const SESSION_COOKIE = "estatehub_session";
const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;
const REMEMBERED_SESSION_DURATION_MS = 30 * SESSION_DURATION_MS;
const BROKER_ACTIONS = new Set([
  "login",
  "signup",
  "properties",
  "reservations",
  "profile",
  "ratings",
  "reservation-status",
  "images",
]);
const ADMIN_ACTION_ROUTES = {
  reservations: "/api/admin/reservations",
  brokers: "/api/admin/brokers",
  users: "/api/admin/users",
  ratings: "/api/admin/ratings",
};
const propertyImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PROPERTY_IMAGE_SIZE, files: 1 },
});

function getImageMimeType(buffer) {
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return "image/png";
  }
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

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
  reservationStore,
  ratingStore,
  brokerStore,
  hashPassword,
  comparePassword,
  uploadPropertyImage,
  clientOrigin = "http://localhost:3000",
  trustProxy = process.env.VERCEL ? 1 : false,
  now = Date.now,
  makeOtp = () => String(randomInt(0, 1_000_000)).padStart(6, "0"),
}) {
  if (!userStore || !mailer || !otpSecret || !sessionSecret || !adminEmail || !adminPassword ||
      !propertyStore || !reservationStore || !ratingStore || !brokerStore ||
      !hashPassword || !comparePassword) {
    throw new Error("Missing required authentication service dependencies.");
  }

  const app = express();
  app.set("trust proxy", trustProxy);
  app.use(cors({ origin: clientOrigin, credentials: true }));
  app.use(express.json({ limit: "4mb" }));
  app.use(cookieParser());
  app.use((request, _response, next) => {
    const brokerUrl = new URL(request.url, "http://localhost");
    const action = brokerUrl.searchParams.get("action");
    if (brokerUrl.pathname !== "/api/broker" || !BROKER_ACTIONS.has(action)) {
      return next();
    }

    let path = `/api/broker/${action}`;
    if (action === "reservations" && request.method === "DELETE") {
      const id = brokerUrl.searchParams.get("id");
      if (id) path += `/${encodeURIComponent(id)}`;
    }
    request.url = path;
    return next();
  });
  app.use((request, _response, next) => {
    const requestUrl = new URL(request.url, "http://localhost");
    if (requestUrl.pathname === "/api/admin/properties") {
      const action = requestUrl.searchParams.get("action");
      if (action === "broker") {
        const email = requestUrl.searchParams.get("email");
        if (email) {
          request.url = `/api/admin/brokers/${encodeURIComponent(email)}`;
        }
      } else if (Object.hasOwn(ADMIN_ACTION_ROUTES, action)) {
        request.url = ADMIN_ACTION_ROUTES[action];
      }
    } else if (
      requestUrl.pathname === "/api/admin/brokers" &&
      ["PATCH", "DELETE"].includes(request.method)
    ) {
      const email = requestUrl.searchParams.get("email");
      if (email) {
        request.url = `/api/admin/brokers/${encodeURIComponent(email)}`;
      }
    }
    return next();
  });

  const signupLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many signup attempts. Please try again later." },
    validate: { forwardedHeader: false },
  });
  const verifyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many verification attempts. Please try again later." },
    validate: { forwardedHeader: false },
  });
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many login attempts. Please try again later." },
    validate: { forwardedHeader: false },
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

    if (email === adminEmail.trim().toLowerCase()) {
      return response.status(401).json({ error: "Invalid email or password." });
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

  app.post("/api/admin/login", loginLimiter, async (request, response) => {
    const email = typeof request.body.email === "string"
      ? request.body.email.trim().toLowerCase()
      : "";
    const password = typeof request.body.password === "string"
      ? request.body.password
      : "";

    if (email !== adminEmail.trim().toLowerCase() ||
        !passwordsMatch(password, adminPassword)) {
      return response.status(401).json({ error: "Invalid admin credentials." });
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
      message: "Admin login successful.",
      user: {
        id: "admin",
        name: "EstateHub Admin",
        email,
        role: "admin",
      },
    });
  });

  app.post("/api/broker/login", loginLimiter, async (request, response) => {
    const email = typeof request.body.email === "string"
      ? request.body.email.trim().toLowerCase()
      : "";
    const password = typeof request.body.password === "string"
      ? request.body.password
      : "";

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !password || Buffer.byteLength(password, "utf8") > 72) {
      return response.status(400).json({ error: "Enter a valid email and password." });
    }

    const broker = await brokerStore.findCredentialsByEmail(email);
    if (!broker || !(await comparePassword(password, broker.passwordHash))) {
      return response.status(401).json({ error: "Invalid broker credentials." });
    }

    const rememberMe = request.body.rememberMe === true;
    const sessionDuration = rememberMe
      ? REMEMBERED_SESSION_DURATION_MS
      : SESSION_DURATION_MS;
    const token = jwt.sign(
      { email, role: "broker" },
      sessionSecret,
      {
        subject: "broker",
        issuer: "estatehub",
        expiresIn: Math.floor(sessionDuration / 1000),
      }
    );
    const sessionCookieOptions = rememberMe
      ? { ...cookieOptions, maxAge: sessionDuration }
      : cookieOptions;

    response.cookie(SESSION_COOKIE, token, sessionCookieOptions);
    return response.json({
      message: "Broker login successful.",
      user: {
        id: "broker",
        name: broker.name,
        email,
        role: "broker",
        broker: await brokerStore.findByEmail(email),
      },
    });
  });

  app.post("/api/broker/signup", loginLimiter, async (request, response) => {
    const name = typeof request.body.name === "string" ? request.body.name.trim() : "";
    const email = typeof request.body.email === "string"
      ? request.body.email.trim().toLowerCase()
      : "";
    const password = typeof request.body.password === "string"
      ? request.body.password
      : "";
    const phone = typeof request.body.phone === "string"
      ? request.body.phone.trim()
      : "";
    const company = typeof request.body.company === "string"
      ? request.body.company.trim()
      : "";
    const license = typeof request.body.license === "string"
      ? request.body.license.trim()
      : "";

    if (!name || name.length > 100 || email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        password.length < 8 || Buffer.byteLength(password, "utf8") > 72 ||
        !phone || phone.length > 30 || company.length > 100 || license.length > 100) {
      return response.status(400).json({
        error: "Enter your name, valid email, phone, and a password of 8 to 72 UTF-8 bytes.",
      });
    }

    if (await brokerStore.findByEmail(email)) {
      return response.status(409).json({
        error: "A broker account already exists for this email.",
      });
    }

    const broker = {
      name,
      email,
      phone,
      company,
      license,
      passwordHash: await hashPassword(password),
      createdAt: new Date(),
    };
    try {
      await brokerStore.create(broker);
    } catch (error) {
      if (error.code === 11000 || error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({
          error: "A broker account already exists for this email.",
        });
      }
      throw error;
    }
    return response.status(201).json({
      message: "Broker account created.",
      broker: { name, email, phone, company, license },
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

      if (session.role === "broker" && userId === "broker") {
        const broker = await brokerStore.findByEmail(session.email);
        if (!broker) {
          return response.status(401).json({ error: "Authentication required." });
        }
        return response.json({
          user: {
            id: "broker",
            name: broker.name,
            email: session.email,
            role: "broker",
            broker,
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
    const properties = await propertyStore.list();
    const ratings = await ratingStore.all();
    const enriched = properties.map((property) => {
      const propertyRatings = ratings.filter(
        (rating) => Number(rating.propertyId) === Number(property.id)
      );
      const average = propertyRatings.length
        ? propertyRatings.reduce((sum, rating) => sum + Number(rating.rating), 0) /
          propertyRatings.length
        : 0;
      return {
        ...property,
        ratingAverage: Number(average.toFixed(1)),
        ratingCount: propertyRatings.length,
        ratings: propertyRatings
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map(({ name, rating, review, createdAt }) => ({
            name,
            rating: Number(rating),
            review: review || "",
            createdAt,
          })),
      };
    });
    return response.json({ properties: enriched });
  });

  app.post("/api/properties/:id/rate", async (request, response) => {
    const propertyId = Number(request.params.id);
    const rating = Number(request.body.rating);
    const name = typeof request.body.name === "string" ? request.body.name.trim() : "";
    const review = typeof request.body.review === "string"
      ? request.body.review.trim()
      : "";

    if (!Number.isInteger(rating) || rating < 1 || rating > 5 ||
        !name || name.length > 100 || review.length > 1000) {
      return response.status(400).json({
        error: "Enter your name, choose a rating from 1 to 5, and keep reviews under 1,000 characters.",
      });
    }

    const property = (await propertyStore.list()).find(
      (item) => Number(item.id) === propertyId
    );
    if (!property) {
      return response.status(404).json({ error: "Property not found." });
    }

    const submittedRating = {
      propertyId,
      propertyTitle: property.title,
      name,
      rating,
      review,
      createdAt: new Date(),
    };
    await ratingStore.create(submittedRating);
    const ratings = await ratingStore.forProperty(propertyId);
    const average = ratings.reduce((sum, item) => sum + Number(item.rating), 0) /
      ratings.length;
    return response.status(201).json({
      message: "Thank you for rating this property.",
      ratingAverage: Number(average.toFixed(1)),
      ratingCount: ratings.length,
      rating: {
        name,
        rating,
        review,
        createdAt: submittedRating.createdAt,
      },
    });
  });

  app.post("/api/properties/:id/reserve", async (request, response) => {
    const name = typeof request.body.name === "string" ? request.body.name.trim() : "";
    const email = typeof request.body.email === "string"
      ? request.body.email.trim().toLowerCase()
      : "";
    const phone = typeof request.body.phone === "string" ? request.body.phone.trim() : "";
    const message = typeof request.body.message === "string"
      ? request.body.message.trim()
      : "";
    const propertyId = Number(request.params.id);

    if (!name || name.length > 100 || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !phone || phone.length > 30) {
      return response.status(400).json({
        error: "Enter your name, valid email, and phone number.",
      });
    }

    const properties = await propertyStore.list();
    const property = properties.find((item) => Number(item.id) === propertyId);
    if (!property) {
      return response.status(404).json({ error: "Property not found." });
    }

    const reservation = {
      propertyId,
      propertyTitle: property.title,
      propertyLocation: property.location,
      propertyImage: property.image,
      broker: property.broker || null,
      name,
      email,
      phone,
      message,
      status: "pending",
      createdAt: new Date(),
    };
    await reservationStore.create(reservation);
    return response.status(201).json({
      message: "Property reservation request sent.",
      reservation: {
        propertyTitle: property.title,
        name,
        email,
        phone,
        status: "pending",
      },
    });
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

  function receivePropertyImage(request, response, next) {
    propertyImageUpload.single("image")(request, response, (error) => {
      if (!error) {
        return next();
      }
      const tooLarge = error instanceof multer.MulterError &&
        error.code === "LIMIT_FILE_SIZE";
      return response.status(tooLarge ? 413 : 400).json({
        error: tooLarge
          ? "Please choose an image smaller than 10 MB."
          : "Could not process the uploaded image.",
      });
    });
  }

  async function requireBroker(request, response, next) {
    const token = request.cookies[SESSION_COOKIE];
    if (!token) {
      return response.status(401).json({ error: "Broker authentication required." });
    }
    let session;
    try {
      session = jwt.verify(token, sessionSecret, { issuer: "estatehub" });
    } catch (error) {
      if (!(error instanceof jwt.JsonWebTokenError)) throw error;
      return response.status(401).json({ error: "Broker authentication required." });
    }
    if (session.role !== "broker" || session.sub !== "broker") {
      return response.status(403).json({ error: "Broker access required." });
    }
    const broker = await brokerStore.findByEmail(session.email);
    if (!broker) {
      return response.status(401).json({ error: "Broker authentication required." });
    }
    request.broker = broker;
    return next();
  }

  async function handlePropertyImageUpload(request, response) {
    if (!request.file) {
      return response.status(400).json({ error: "Choose an image to upload." });
    }
    const detectedMimeType = getImageMimeType(request.file.buffer);
    if (!detectedMimeType || detectedMimeType !== request.file.mimetype) {
      return response.status(400).json({
        error: "Upload a valid JPG, PNG, or WebP image.",
      });
    }
    if (!uploadPropertyImage) {
      return response.status(503).json({
        error: "Image uploads are not configured on the server.",
      });
    }

    try {
      const uploaded = await uploadPropertyImage({
        buffer: request.file.buffer,
        mimetype: detectedMimeType,
      });
      if (typeof uploaded?.secure_url !== "string" || !uploaded.secure_url) {
        throw new Error("Cloudinary did not return a secure image URL.");
      }
      return response.json({ image: uploaded.secure_url });
    } catch (error) {
      console.error("Could not upload property image to Cloudinary:", error.message);
      return response.status(502).json({
        error: "Image upload failed. Please try again.",
      });
    }
  }

  app.post("/api/admin/images", requireAdmin, receivePropertyImage, handlePropertyImageUpload);
  app.post("/api/broker/images", requireBroker, receivePropertyImage, handlePropertyImageUpload);

  app.post("/api/broker/properties", requireBroker, async (request, response) => {
    const property = request.body;
    if (!property.title || !property.location || !property.image ||
        typeof property.image !== "string" || property.image.length > 4_000_000) {
      return response.status(400).json({ error: "Title, location, and image are required." });
    }
    const existingIds = new Set((await propertyStore.list()).map((item) => Number(item.id)));
    let id = Date.now();
    while (existingIds.has(id)) id += 1;
    const saved = {
      ...property,
      id,
      price: Number(property.price),
      bedrooms: Number(property.bedrooms),
      bathrooms: Number(property.bathrooms),
      area: Number(property.area),
      yearBuilt: property.yearBuilt ? Number(property.yearBuilt) : undefined,
      parking: property.parking ? Number(property.parking) : undefined,
      amenities: typeof property.amenities === "string"
        ? property.amenities.split(",").map((item) => item.trim()).filter(Boolean)
        : [],
      broker: request.broker,
      brokerEmail: request.broker.email,
    };
    await propertyStore.save(saved);
    return response.json({ property: saved });
  });

  app.post("/api/admin/properties", requireAdmin, async (request, response) => {
    const property = request.body;
    if (!property.title || !property.location || !property.image ||
        typeof property.image !== "string" || property.image.length > 4_000_000) {
      return response.status(400).json({ error: "Title, location, and image are required." });
    }
    const saved = {
      ...property,
      id: Number(property.id) || Date.now(),
      price: Number(property.price),
      bedrooms: Number(property.bedrooms),
      bathrooms: Number(property.bathrooms),
      area: Number(property.area),
      yearBuilt: property.yearBuilt ? Number(property.yearBuilt) : undefined,
      parking: property.parking ? Number(property.parking) : undefined,
      amenities: typeof property.amenities === "string"
        ? property.amenities.split(",").map((item) => item.trim()).filter(Boolean)
        : Array.isArray(property.amenities)
          ? property.amenities.map((item) => String(item).trim()).filter(Boolean)
          : [],
      broker: property.brokerName ? {
        name: property.brokerName.trim(),
        phone: property.brokerPhone?.trim() || "",
        email: property.brokerEmail?.trim().toLowerCase() || "",
        company: property.brokerCompany?.trim() || "",
        license: property.brokerLicense?.trim() || "",
      } : property.broker,
      brokerEmail: property.brokerEmail?.trim().toLowerCase() || property.broker?.email,
    };
    await propertyStore.save(saved);
    return response.json({ property: saved });
  });

  app.get("/api/admin/reservations", requireAdmin, async (_request, response) => {
    return response.json({ reservations: await reservationStore.list() });
  });

  app.get("/api/admin/brokers", requireAdmin, async (_request, response) => {
    return response.json({ brokers: await brokerStore.list() });
  });

  app.patch("/api/admin/brokers/:email", requireAdmin, async (request, response) => {
    const oldEmail = request.params.email.trim().toLowerCase();
    const name = typeof request.body.name === "string" ? request.body.name.trim() : "";
    const email = typeof request.body.email === "string"
      ? request.body.email.trim().toLowerCase()
      : "";
    const phone = typeof request.body.phone === "string" ? request.body.phone.trim() : "";
    const company = typeof request.body.company === "string"
      ? request.body.company.trim()
      : "";
    const license = typeof request.body.license === "string"
      ? request.body.license.trim()
      : "";

    if (!name || name.length > 100 || email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !phone || phone.length > 30 || company.length > 100 || license.length > 100) {
      return response.status(400).json({
        error: "Enter a valid name, email, and phone; keep company and license under 100 characters.",
      });
    }

    const broker = await brokerStore.findByEmail(oldEmail);
    if (!broker) {
      return response.status(404).json({ error: "Broker not found." });
    }
    if (email !== oldEmail && await brokerStore.findByEmail(email)) {
      return response.status(409).json({ error: "A broker with that email already exists." });
    }

    const updatedBroker = { name, email, phone, company, license };
    try {
      if (!(await brokerStore.updateByEmail(oldEmail, updatedBroker))) {
        return response.status(404).json({ error: "Broker not found." });
      }
    } catch (error) {
      if (error.code === 11000) {
        return response.status(409).json({ error: "A broker with that email already exists." });
      }
      throw error;
    }

    await propertyStore.updateBrokerProfile(oldEmail, updatedBroker);
    await reservationStore.updateBrokerProfile(oldEmail, updatedBroker);
    return response.json({ broker: updatedBroker });
  });

  app.delete("/api/admin/brokers/:email", requireAdmin, async (request, response) => {
    const email = request.params.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return response.status(400).json({ error: "Invalid broker email." });
    }
    if (!(await brokerStore.findByEmail(email))) {
      return response.status(404).json({ error: "Broker not found." });
    }

    const propertyIds = await propertyStore.removeByBrokerEmail(email);
    await reservationStore.removeByBroker(email, propertyIds);
    await ratingStore.removeForPropertyIds(propertyIds);
    await brokerStore.removeByEmail(email);
    return response.json({
      message: "Broker and all associated listings and records deleted.",
      propertyIds,
    });
  });

  app.get("/api/admin/ratings", requireAdmin, async (_request, response) => {
    const ratings = await ratingStore.all();
    return response.json({
      ratings: ratings.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    });
  });

  app.get("/api/admin/users", requireAdmin, async (_request, response) => {
    return response.json({ users: await userStore.listUsers() });
  });

  app.delete("/api/admin/reservations/:id", requireAdmin, async (request, response) => {
    const id = request.params.id;
    if (!/^[0-9a-f]{24}$/i.test(id)) {
      return response.status(400).json({ error: "Invalid reservation ID." });
    }
    await reservationStore.remove(id);
    return response.json({ message: "Reservation deleted." });
  });

  app.get("/api/broker/reservations", requireBroker, async (request, response) => {
    const reservations = await reservationStore.list();
    return response.json({
      reservations: reservations.filter(
        (reservation) => reservation.broker?.email === request.broker.email
      ),
    });
  });

  app.post("/api/broker/reservation-status", requireBroker, async (request, response) => {
    const id = typeof request.body.id === "string" ? request.body.id : "";
    const status = request.body.status;
    if (!id || !/^[0-9a-f]{24}$/i.test(id) ||
        !["pending", "contacted", "reserved"].includes(status)) {
      return response.status(400).json({ error: "Invalid reservation status." });
    }

    const ownedReservation = (await reservationStore.list()).find(
      (item) => String(item._id) === id &&
        item.broker?.email === request.broker.email
    );
    if (!ownedReservation) {
      return response.status(404).json({ error: "Reservation not found." });
    }
    const reservation = await reservationStore.updateStatus(id, status);
    if (status === "reserved") {
      await propertyStore.markReserved(reservation.propertyId);
    }
    return response.json({ reservation });
  });

  app.delete("/api/broker/reservations/:id", requireBroker, async (request, response) => {
    const id = request.params.id;
    if (!/^[0-9a-f]{24}$/i.test(id)) {
      return response.status(400).json({ error: "Invalid reservation ID." });
    }
    const ownedReservation = (await reservationStore.list()).find(
      (item) => String(item._id) === id &&
        item.broker?.email === request.broker.email
    );
    if (!ownedReservation) {
      return response.status(404).json({ error: "Reservation not found." });
    }
    await reservationStore.remove(id);
    return response.json({ message: "Reservation deleted." });
  });

  app.get("/api/broker/profile", async (_request, response) => {
    const brokers = await brokerStore.list();
    return response.json({ brokers });
  });

  app.get("/api/broker/ratings", requireBroker, async (request, response) => {
    const properties = await propertyStore.list();
    const propertyIds = new Set(
      properties
        .filter((property) => property.brokerEmail?.toLowerCase() === request.broker.email)
        .map((property) => Number(property.id))
    );
    const ratings = (await ratingStore.all())
      .filter((rating) => propertyIds.has(Number(rating.propertyId)))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return response.json({ ratings });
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
