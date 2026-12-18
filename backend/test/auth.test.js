import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "node:http";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app.js";

const users = new Map();
const pendingSignups = new Map();
const brokers = new Map([
  ["broker@example.com", {
    name: "Test Broker",
    email: "broker@example.com",
    phone: "+91-1234567890",
    company: "EstateHub",
    license: "Test License",
    passwordHash: "hashed:broker-password-123",
  }],
]);
const reservations = [
  {
    _id: "507f1f77bcf86cd799439012",
    propertyId: 123,
    broker: { email: "broker@example.com" },
    propertyTitle: "Broker's property",
    name: "Interested User",
    email: "interested@example.com",
    phone: "+91-0000000000",
  },
  {
    _id: "507f1f77bcf86cd799439013",
    broker: { email: "anotherbroker@example.com" },
    propertyTitle: "Another property",
    name: "Another User",
    email: "another-user@example.com",
    phone: "+91-0000000001",
  },
];
const properties = [
  {
    id: 123,
    title: "Rated Estate",
    brokerEmail: "broker@example.com",
    broker: {
      name: "Test Broker",
      email: "broker@example.com",
      phone: "+91-1234567890",
      company: "EstateHub",
      license: "Test License",
    },
  },
];
const propertyRatings = [
  {
    propertyId: 123,
    propertyTitle: "Rated Estate",
    name: "First Reviewer",
    rating: 4,
    review: "Bright and welcoming.",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  },
  {
    propertyId: 123,
    propertyTitle: "Rated Estate",
    name: "Second Reviewer",
    rating: 5,
    review: "Excellent location.",
    createdAt: new Date("2026-01-02T00:00:00.000Z"),
  },
];
const uploadedImages = [];
const sentMessages = [];
let currentTime = 1_000_000;

const app = createApp({
  userStore: {
    findByEmail(email) {
      return users.get(email);
    },
    findCredentialsByEmail(email) {
      return users.get(email);
    },
    findById(id) {
      return [...users.values()].find((user) => String(user.id) === String(id));
    },
    listUsers() {
      return [...users.values()].map(({ passwordHash, ...user }) => user);
    },
    findPendingSignup(email) {
      return pendingSignups.get(email);
    },
    savePendingSignup(signup) {
      pendingSignups.set(signup.email, { ...signup });
    },
    deletePendingSignup(email, otpHash) {
      const current = pendingSignups.get(email);
      if (!otpHash || current?.otpHash.equals(otpHash)) {
        pendingSignups.delete(email);
      }
    },
    incrementPendingSignupAttempts(email) {
      const pending = pendingSignups.get(email);
      if (!pending) {
        return 0;
      }
      pending.attempts += 1;
      return 1;
    },
    create(user) {
      if (users.has(user.email)) {
        const error = new Error("Duplicate email");
        error.code = 11000;
        throw error;
      }
      users.set(user.email, {
        ...user,
        id: "507f1f77bcf86cd799439011",
      });
    },
  },
  mailer: {
    async sendMail(message) {
      sentMessages.push(message);
    },
  },
  otpSecret: "test-secret-with-more-than-thirty-two-characters",
  sessionSecret: "session-secret-with-more-than-thirty-two-characters",
  adminEmail: "admin@example.com",
  adminPassword: "admin-password-123",
  brokerEmail: "broker@example.com",
  brokerPassword: "broker-password-123",
  brokerProfile: {
    name: "Test Broker",
    phone: "+91-1234567890",
    email: "broker@example.com",
    license: "Test License",
    company: "EstateHub",
  },
  propertyStore: {
    async list() { return properties; },
    async save() {},
    async remove() {},
    async updateBrokerProfile(oldEmail, broker) {
      for (const property of properties) {
        if (property.brokerEmail === oldEmail || property.broker?.email === oldEmail) {
          property.brokerEmail = broker.email;
          property.broker = { ...broker };
        }
      }
    },
    async removeByBrokerEmail(email) {
      const propertyIds = [];
      for (let index = properties.length - 1; index >= 0; index -= 1) {
        const property = properties[index];
        if (property.brokerEmail === email || property.broker?.email === email) {
          propertyIds.push(property.id);
          properties.splice(index, 1);
        }
      }
      return propertyIds;
    },
    async listUsers() { return []; },
  },
  brokerStore: {
    async findByEmail(email) {
      const broker = brokers.get(email);
      if (!broker) return undefined;
      const { passwordHash, ...profile } = broker;
      return profile;
    },
    async findCredentialsByEmail(email) {
      return brokers.get(email);
    },
    async create(broker) {
      if (brokers.has(broker.email)) {
        const error = new Error("Duplicate email");
        error.code = 11000;
        throw error;
      }
      brokers.set(broker.email, { ...broker });
    },
    async updateByEmail(email, profile) {
      const existing = brokers.get(email);
      if (!existing) return false;
      brokers.delete(email);
      brokers.set(profile.email, { ...existing, ...profile });
      return true;
    },
    async removeByEmail(email) {
      return brokers.delete(email);
    },
    async list() {
      return [...brokers.values()].map(({ passwordHash, ...profile }) => profile);
    },
  },
  reservationStore: {
    async create() {},
    async list() { return reservations; },
    async updateBrokerProfile(oldEmail, broker) {
      for (const reservation of reservations) {
        if (reservation.broker?.email === oldEmail) {
          reservation.broker = { ...broker };
        }
      }
    },
    async removeByBroker(email, propertyIds) {
      const propertyIdSet = new Set(propertyIds.map(Number));
      for (let index = reservations.length - 1; index >= 0; index -= 1) {
        const reservation = reservations[index];
        if (
          reservation.broker?.email === email ||
          propertyIdSet.has(Number(reservation.propertyId))
        ) {
          reservations.splice(index, 1);
        }
      }
    },
  },
  ratingStore: {
    async create(rating) { propertyRatings.push(rating); },
    async forProperty(propertyId) {
      return propertyRatings.filter((rating) => rating.propertyId === propertyId);
    },
    async all() { return propertyRatings; },
    async removeForPropertyIds(propertyIds) {
      const propertyIdSet = new Set(propertyIds.map(Number));
      for (let index = propertyRatings.length - 1; index >= 0; index -= 1) {
        if (propertyIdSet.has(Number(propertyRatings[index].propertyId))) {
          propertyRatings.splice(index, 1);
        }
      }
    },
  },
  hashPassword: async (password) => `hashed:${password}`,
  comparePassword: async (password, passwordHash) => passwordHash === `hashed:${password}`,
  uploadPropertyImage: async ({ buffer, mimetype }) => {
    uploadedImages.push({ buffer, mimetype });
    return { secure_url: "https://res.cloudinary.com/estatehub/image/upload/property.jpg" };
  },
  trustProxy: 1,
  now: () => currentTime,
  makeOtp: () => "123456",
});

const server = createServer(app);
let baseUrl;

before(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

async function post(path, body) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function get(path, headers = {}) {
  return fetch(`${baseUrl}${path}`, { headers });
}

test("signup emails an OTP and only creates an account after successful verification", async () => {
  const signupResponse = await post("/api/auth/signup", {
    name: "Test User",
    email: "Test@example.com",
    password: "safe-password",
  });

  assert.equal(signupResponse.status, 202);
  assert.equal(sentMessages.length, 1);
  assert.match(sentMessages[0].text, /123456/);
  assert.equal(users.has("test@example.com"), false);

  const invalidResponse = await post("/api/auth/verify-otp", {
    email: "test@example.com",
    otp: "000000",
  });

  assert.equal(invalidResponse.status, 400);
  assert.equal(users.has("test@example.com"), false);

  const verifyResponse = await post("/api/auth/verify-otp", {
    email: "test@example.com",
    otp: "123456",
  });

  assert.equal(verifyResponse.status, 201);
  assert.equal(users.get("test@example.com").passwordHash, "hashed:safe-password");

  const invalidLoginResponse = await post("/api/auth/login", {
    email: "test@example.com",
    password: "wrong-password",
  });
  assert.equal(invalidLoginResponse.status, 401);
  assert.deepEqual(await invalidLoginResponse.json(), {
    error: "Invalid email or password.",
  });

  const loginResponse = await post("/api/auth/login", {
    email: "TEST@example.com",
    password: "safe-password",
    rememberMe: true,
  });
  assert.equal(loginResponse.status, 200);
  assert.match(loginResponse.headers.get("set-cookie"), /HttpOnly/i);
  const cookie = loginResponse.headers.get("set-cookie").split(";")[0];

  const sessionResponse = await get("/api/auth/me", { Cookie: cookie });
  assert.equal(sessionResponse.status, 200);
  assert.equal((await sessionResponse.json()).user.email, "test@example.com");

  const logoutResponse = await post("/api/auth/logout", {});
  assert.equal(logoutResponse.status, 200);
  assert.match(logoutResponse.headers.get("set-cookie"), /estatehub_session=;/);
  assert.match(logoutResponse.headers.get("set-cookie"), /Expires=Thu, 01 Jan 1970/i);
});

test("keeps admin authentication separate from user login", async () => {
  const userLoginResponse = await post("/api/auth/login", {
    email: "ADMIN@example.com",
    password: "admin-password-123",
  });

  assert.equal(userLoginResponse.status, 401);

  const wrongAdminResponse = await post("/api/admin/login", {
    email: "admin@example.com",
    password: "wrong-admin-password",
  });

  assert.equal(wrongAdminResponse.status, 401);

  const adminLoginResponse = await post("/api/admin/login", {
    email: "ADMIN@example.com",
    password: "admin-password-123",
  });
  assert.equal(adminLoginResponse.status, 200);
  assert.equal((await adminLoginResponse.json()).user.role, "admin");

  const cookie = adminLoginResponse.headers.get("set-cookie").split(";")[0];
  const sessionResponse = await get("/api/auth/me", { Cookie: cookie });
  assert.equal(sessionResponse.status, 200);
  assert.deepEqual((await sessionResponse.json()).user, {
    id: "admin",
    name: "EstateHub Admin",
    email: "admin@example.com",
    role: "admin",
  });

  const brokerListResponse = await get("/api/admin/brokers", { Cookie: cookie });
  assert.equal(brokerListResponse.status, 200);
  const brokerList = await brokerListResponse.json();
  assert.ok(brokerList.brokers.some((broker) => broker.email === "broker@example.com"));
  assert.equal("passwordHash" in brokerList.brokers[0], false);

  const userListResponse = await get("/api/admin/users", { Cookie: cookie });
  assert.equal(userListResponse.status, 200);
  const userList = await userListResponse.json();
  assert.ok(userList.users.some((user) => user.email === "test@example.com"));
  assert.equal(userList.users.some((user) => "passwordHash" in user), false);

  const ratingsResponse = await get("/api/admin/ratings", { Cookie: cookie });
  assert.equal(ratingsResponse.status, 200);
  assert.equal((await ratingsResponse.json()).ratings.length, 2);
});

test("uploads property images to Cloudinary only for authenticated admins", async () => {
  const unauthenticatedResponse = await fetch(`${baseUrl}/api/admin/images`, {
    method: "POST",
  });
  assert.equal(unauthenticatedResponse.status, 401);

  const token = jwt.sign(
    { email: "admin@example.com", role: "admin" },
    "session-secret-with-more-than-thirty-two-characters",
    { subject: "admin", issuer: "estatehub" }
  );
  const cookie = `estatehub_session=${token}`;
  const formData = new FormData();
  formData.append(
    "image",
    new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" }),
    "property.jpg"
  );
  const response = await fetch(`${baseUrl}/api/admin/images`, {
    method: "POST",
    headers: { Cookie: cookie },
    body: formData,
  });

  assert.equal(response.status, 200);
  assert.equal(
    (await response.json()).image,
    "https://res.cloudinary.com/estatehub/image/upload/property.jpg"
  );
  assert.equal(uploadedImages.at(-1).mimetype, "image/jpeg");
  assert.deepEqual(uploadedImages.at(-1).buffer, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
});

test("logs in a broker with a dedicated broker account", async () => {
  const wrongResponse = await post("/api/broker/login", {
    email: "broker@example.com",
    password: "wrong-broker-password",
  });
  assert.equal(wrongResponse.status, 401);

  const loginResponse = await post("/api/broker?action=login", {
    email: "BROKER@example.com",
    password: "broker-password-123",
  });
  assert.equal(loginResponse.status, 200);
  assert.equal((await loginResponse.json()).user.role, "broker");

  const cookie = loginResponse.headers.get("set-cookie").split(";")[0];
  const sessionResponse = await get("/api/auth/me", { Cookie: cookie });
  assert.equal(sessionResponse.status, 200);
  assert.equal((await sessionResponse.json()).user.broker.name, "Test Broker");

  const photoData = new FormData();
  photoData.append(
    "image",
    new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" }),
    "property.jpg"
  );
  const imageResponse = await fetch(`${baseUrl}/api/broker?action=images`, {
    method: "POST",
    headers: { Cookie: cookie },
    body: photoData,
  });
  assert.equal(imageResponse.status, 200);
  assert.equal(
    (await imageResponse.json()).image,
    "https://res.cloudinary.com/estatehub/image/upload/property.jpg"
  );

  const reservationsResponse = await get("/api/broker/reservations", {
    Cookie: cookie,
  });
  const brokerReservations = await reservationsResponse.json();
  assert.equal(brokerReservations.reservations.length, 1);
  assert.equal(brokerReservations.reservations[0].email, "interested@example.com");
  const ratingsResponse = await get("/api/broker/ratings", { Cookie: cookie });
  assert.equal(ratingsResponse.status, 200);
  assert.equal((await ratingsResponse.json()).ratings.length, 2);
});

test("property responses include user review details and updated aggregates", async () => {
  const listResponse = await get("/api/properties");
  const listedProperty = (await listResponse.json()).properties[0];
  assert.equal(listedProperty.ratingAverage, 4.5);
  assert.equal(listedProperty.ratingCount, 2);
  assert.equal(listedProperty.ratings[0].name, "Second Reviewer");

  const ratingResponse = await post("/api/properties/123/rate", {
    name: "Third Reviewer",
    rating: 3,
    review: "Good overall.",
  });
  assert.equal(ratingResponse.status, 201);
  const responseBody = await ratingResponse.json();
  assert.equal(responseBody.ratingCount, 3);
  assert.equal(responseBody.rating.name, "Third Reviewer");
  assert.equal(responseBody.ratingAverage, 4);
});

test("brokers can sign up, sign in, and appear in public profiles without password hashes", async () => {
  const signupResponse = await post("/api/broker/signup", {
    name: "New Broker",
    email: "NEWBROKER@example.com",
    phone: "+91-9876543210",
    company: "New Realty",
    license: "BR-123",
    password: "new-broker-password",
  });
  assert.equal(signupResponse.status, 201);
  assert.equal(brokers.get("newbroker@example.com").passwordHash, "hashed:new-broker-password");
  assert.equal("passwordHash" in (await signupResponse.json()).broker, false);

  const duplicateResponse = await post("/api/broker/signup", {
    name: "New Broker",
    email: "newbroker@example.com",
    phone: "+91-9876543210",
    password: "new-broker-password",
  });
  assert.equal(duplicateResponse.status, 409);

  const loginResponse = await post("/api/broker/login", {
    email: "newbroker@example.com",
    password: "new-broker-password",
  });
  assert.equal(loginResponse.status, 200);
  const cookie = loginResponse.headers.get("set-cookie").split(";")[0];

  const profilesResponse = await get("/api/broker/profile");
  const profiles = await profilesResponse.json();
  const profile = profiles.brokers.find((item) => item.email === "newbroker@example.com");
  assert.equal(profilesResponse.status, 200);
  assert.equal(profile.name, "New Broker");
  assert.equal("passwordHash" in profile, false);

  const unrelatedReservationResponse = await post("/api/broker/reservation-status", {
    id: reservations[0]._id,
    status: "reserved",
  });
  assert.equal(unrelatedReservationResponse.status, 401);
  const protectedResponse = await fetch(`${baseUrl}/api/broker/reservation-status`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: JSON.stringify({ id: reservations[0]._id, status: "reserved" }),
  });
  assert.equal(protectedResponse.status, 404);
  const brokerUsersResponse = await get("/api/broker/users", { Cookie: cookie });
  assert.equal(brokerUsersResponse.status, 404);
});

test("rejects repeated OTP requests during the resend cooldown", async () => {
  const signupResponse = await post("/api/auth/signup", {
    name: "Another User",
    email: "another@example.com",
    password: "safe-password",
  });
  assert.equal(signupResponse.status, 202);

  const resendResponse = await post("/api/auth/signup", {
    name: "Another User",
    email: "another@example.com",
    password: "safe-password",
  });
  assert.equal(resendResponse.status, 429);
});

test("expires OTPs and removes unverified signup data", async () => {
  const signupResponse = await post("/api/auth/signup", {
    name: "Expired User",
    email: "expired@example.com",
    password: "safe-password",
  });
  assert.equal(signupResponse.status, 202);

  currentTime += 11 * 60 * 1000;
  const verifyResponse = await post("/api/auth/verify-otp", {
    email: "expired@example.com",
    otp: "123456",
  });
  assert.equal(verifyResponse.status, 410);
  assert.equal(users.has("expired@example.com"), false);
  currentTime = 1_000_000;
});

test("limits incorrect OTP attempts and invalidates the code", async () => {
  const signupResponse = await post("/api/auth/signup", {
    name: "Locked User",
    email: "locked@example.com",
    password: "safe-password",
  });
  assert.equal(signupResponse.status, 202);

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const invalidResponse = await post("/api/auth/verify-otp", {
      email: "locked@example.com",
      otp: "000000",
    });
    assert.equal(invalidResponse.status, 400);
  }

  const lockedResponse = await post("/api/auth/verify-otp", {
    email: "locked@example.com",
    otp: "000000",
  });
  assert.equal(lockedResponse.status, 429);

  const verifyResponse = await post("/api/auth/verify-otp", {
    email: "locked@example.com",
    otp: "123456",
  });
  assert.equal(verifyResponse.status, 400);
});

test("admin can edit broker details and delete all related records", async () => {
  const oldEmail = "broker@example.com";
  const newEmail = "updated-broker@example.com";
  const otherEmail = "other-broker@example.com";
  brokers.set(otherEmail, {
    name: "Other Broker",
    email: otherEmail,
    phone: "+91-2222222222",
    company: "Other Realty",
    license: "Other License",
    passwordHash: "hashed:other-password",
  });
  properties.push({
    id: 456,
    title: "Other Estate",
    brokerEmail: otherEmail,
    broker: { email: otherEmail },
  });
  reservations.push({
    _id: "507f1f77bcf86cd799439014",
    propertyId: 456,
    broker: { email: otherEmail },
    propertyTitle: "Other Estate",
  });
  propertyRatings.push({
    propertyId: 456,
    propertyTitle: "Other Estate",
    name: "Other Reviewer",
    rating: 5,
    review: "Great.",
    createdAt: new Date("2026-01-03T00:00:00.000Z"),
  });

  const token = jwt.sign(
    { email: "admin@example.com", role: "admin" },
    "session-secret-with-more-than-thirty-two-characters",
    { subject: "admin", issuer: "estatehub" }
  );
  const headers = {
    Cookie: `estatehub_session=${token}`,
    "Content-Type": "application/json",
  };
  const brokerUrl = (email) =>
    `${baseUrl}/api/admin/brokers?email=${encodeURIComponent(email)}`;

  const unauthorizedDeleteResponse = await fetch(brokerUrl(oldEmail), {
    method: "DELETE",
  });
  assert.equal(unauthorizedDeleteResponse.status, 401);

  const duplicateResponse = await fetch(brokerUrl(oldEmail), {
    method: "PATCH",
    headers,
    body: JSON.stringify({
      name: "Test Broker",
      email: otherEmail,
      phone: "+91-1234567890",
      company: "EstateHub",
      license: "Test License",
    }),
  });
  assert.equal(duplicateResponse.status, 409);

  const updateResponse = await fetch(brokerUrl(oldEmail), {
    method: "PATCH",
    headers,
    body: JSON.stringify({
      name: "Updated Broker",
      email: newEmail,
      phone: "+91-9999999999",
      company: "Updated Realty",
      license: "Updated License",
    }),
  });
  assert.equal(updateResponse.status, 200);
  assert.equal((await updateResponse.json()).broker.email, newEmail);
  assert.equal(brokers.has(oldEmail), false);
  assert.equal(brokers.get(newEmail).passwordHash, "hashed:broker-password-123");
  assert.equal(properties.find((property) => property.id === 123).brokerEmail, newEmail);
  assert.equal(reservations[0].broker.email, newEmail);

  const deleteResponse = await fetch(brokerUrl(newEmail), {
    method: "DELETE",
    headers: { Cookie: headers.Cookie },
  });
  assert.equal(deleteResponse.status, 200);
  assert.deepEqual((await deleteResponse.json()).propertyIds, [123]);
  assert.equal(brokers.has(newEmail), false);
  assert.deepEqual(properties.map((property) => property.id), [456]);
  assert.equal(reservations.length, 2);
  assert.equal(reservations.some((reservation) => reservation.broker?.email === newEmail), false);
  assert.equal(reservations.some((reservation) => reservation.broker?.email === otherEmail), true);
  assert.deepEqual(propertyRatings.map((rating) => rating.propertyId), [456]);
  assert.equal(brokers.has(otherEmail), true);
});

test("accepts Vercel forwarded client IP headers for rate-limited requests", async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-For": "198.51.100.42",
    },
    body: JSON.stringify({ email: "invalid", password: "" }),
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: "Enter a valid email and password.",
  });
});
