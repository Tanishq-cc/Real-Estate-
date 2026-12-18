import { fileURLToPath } from "node:url";
import { ObjectId } from "mongodb";
import bcrypt from "bcryptjs";
import { v2 as cloudinary } from "cloudinary";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import { createApp } from "./app.js";
import { createUserStore } from "./userStore.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

export function createPropertyStore(database) {
  return {
    async list() {
      return database.collection("properties").find({}).sort({ id: 1 }).toArray();
    },
    async save(property) {
      const propertyData = { ...property };
      delete propertyData._id;
      await database.collection("properties").updateOne(
        { id: property.id },
        { $set: propertyData },
        { upsert: true }
      );
    },
    async remove(id) {
      await database.collection("properties").deleteOne({ id });
    },
    async updateBrokerProfile(oldEmail, broker) {
      const profile = {
        name: broker.name,
        email: broker.email,
        phone: broker.phone,
        company: broker.company,
        license: broker.license,
      };
      await database.collection("properties").updateMany(
        { $or: [{ brokerEmail: oldEmail }, { "broker.email": oldEmail }] },
        { $set: { brokerEmail: broker.email, broker: profile } }
      );
    },
    async removeByBrokerEmail(email) {
      const query = { $or: [{ brokerEmail: email }, { "broker.email": email }] };
      const properties = await database.collection("properties")
        .find(query, { projection: { id: 1 } })
        .toArray();
      await database.collection("properties").deleteMany(query);
      return properties.map((property) => property.id);
    },
    async incrementReservations(id) {
      await database.collection("properties").updateOne(
        { id },
        { $inc: { reservationCount: 1 } }
      );
    },
    async markReserved(id) {
      await database.collection("properties").updateOne(
        { id },
        {
          $inc: { reservationCount: 1 },
          $set: { reservationStatus: "reserved" },
        }
      );
    },
  };
}

export async function createConfiguredApp() {
  const cloudinaryEnvironment = [
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
  ];
  const configuredCloudinaryVariables = cloudinaryEnvironment.filter(
    (key) => process.env[key]
  );
  const cloudinaryConfigured =
    configuredCloudinaryVariables.length === cloudinaryEnvironment.length;
  if (configuredCloudinaryVariables.length > 0 && !cloudinaryConfigured) {
    const missingCloudinaryVariables = cloudinaryEnvironment.filter((key) => !process.env[key]);
    console.warn(
      `Cloudinary image uploads are disabled; missing environment variables: ${missingCloudinaryVariables.join(", ")}`
    );
  }

  if (cloudinaryConfigured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  const uploadPropertyImage = cloudinaryConfigured
    ? ({ buffer }) => new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        { folder: "Real Estate", resource_type: "image" },
        (error, result) => {
          if (error) {
            reject(error);
          } else {
            resolve(result);
          }
        }
      ).end(buffer);
    })
    : undefined;

  const requiredEnvironment = [
    "OTP_SECRET",
    "SESSION_SECRET",
    "SMTP_HOST",
    "SMTP_USER",
    "SMTP_PASS",
    "SMTP_FROM",
    "MONGODB_URI",
    "ADMIN_EMAIL",
    "ADMIN_PASSWORD",
  ];
  const missingEnvironment = requiredEnvironment.filter((key) => !process.env[key]);

  if (missingEnvironment.length > 0) {
    throw new Error(`Missing backend environment variables: ${missingEnvironment.join(", ")}`);
  }
  if (process.env.OTP_SECRET.length < 32) {
    throw new Error("OTP_SECRET must be at least 32 characters long.");
  }
  if (process.env.SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters long.");
  }
  if (process.env.ADMIN_PASSWORD.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters long.");
  }
  if (!/^mongodb(\+srv)?:\/\//.test(process.env.MONGODB_URI)) {
    throw new Error("MONGODB_URI must start with mongodb:// or mongodb+srv://.");
  }

  const smtpPort = Number(process.env.SMTP_PORT || 587);
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error("SMTP_PORT must be a valid TCP port.");
  }

  const mailer = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: smtpPort,
    secure: process.env.SMTP_SECURE === "true",
    disableFileAccess: true,
    disableUrlAccess: true,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  const userStore = await createUserStore({
    uri: process.env.MONGODB_URI,
    database: process.env.MONGODB_DATABASE || undefined,
  });
  await userStore.database.collection("brokers").createIndex(
    { email: 1 },
    { unique: true }
  );
  const propertyStore = createPropertyStore(userStore.database);
  const brokerStore = {
    async create(broker) {
      const db = userStore.database;
      await db.collection("brokers").insertOne(broker);
    },
    async findByEmail(email) {
      const db = userStore.database;
      return db.collection("brokers").findOne(
        { email },
        { projection: { passwordHash: 0 } }
      );
    },
    async findCredentialsByEmail(email) {
      const db = userStore.database;
      return db.collection("brokers").findOne({ email });
    },
    async list() {
      const db = userStore.database;
      return db.collection("brokers").find(
        {},
        { projection: { passwordHash: 0 } }
      ).sort({ createdAt: -1 }).toArray();
    },
    async updateByEmail(email, profile) {
      const result = await userStore.database.collection("brokers").updateOne(
        { email },
        { $set: profile }
      );
      return result.matchedCount > 0;
    },
    async removeByEmail(email) {
      const result = await userStore.database.collection("brokers").deleteOne({ email });
      return result.deletedCount > 0;
    },
  };
  const reservationStore = {
    async create(reservation) {
      const db = userStore.database;
      await db.collection("reservations").insertOne(reservation);
    },
    async list() {
      const db = userStore.database;
      return db.collection("reservations").find({}).sort({ createdAt: -1 }).toArray();
    },
    async updateStatus(id, status) {
      const db = userStore.database;
      const result = await db.collection("reservations").findOneAndUpdate(
        { _id: ObjectId.createFromHexString(id) },
        { $set: { status } },
        { returnDocument: "after" }
      );
      return result;
    },
    async remove(id) {
      const db = userStore.database;
      await db.collection("reservations").deleteOne({
        _id: ObjectId.createFromHexString(id),
      });
    },
    async updateBrokerProfile(oldEmail, broker) {
      const profile = {
        name: broker.name,
        email: broker.email,
        phone: broker.phone,
        company: broker.company,
        license: broker.license,
      };
      await userStore.database.collection("reservations").updateMany(
        { "broker.email": oldEmail },
        { $set: { broker: profile } }
      );
    },
    async removeByBroker(email, propertyIds) {
      const result = await userStore.database.collection("reservations").deleteMany({
        $or: [
          { "broker.email": email },
          { propertyId: { $in: propertyIds } },
        ],
      });
      return result.deletedCount;
    },
  };
  const ratingStore = {
    async create(rating) {
      const db = userStore.database;
      await db.collection("ratings").insertOne(rating);
    },
    async forProperty(propertyId) {
      const db = userStore.database;
      return db.collection("ratings").find({ propertyId }).sort({ createdAt: -1 }).toArray();
    },
    async all() {
      const db = userStore.database;
      return db.collection("ratings").find({}).toArray();
    },
    async removeForPropertyIds(propertyIds) {
      if (propertyIds.length === 0) return 0;
      const result = await userStore.database.collection("ratings").deleteMany({
        propertyId: { $in: propertyIds },
      });
      return result.deletedCount;
    },
  };

  return {
    app: createApp({
      userStore,
      mailer: {
        sendMail(message) {
          return mailer.sendMail({ from: process.env.SMTP_FROM, ...message });
        },
      },
      otpSecret: process.env.OTP_SECRET,
      sessionSecret: process.env.SESSION_SECRET,
      adminEmail: process.env.ADMIN_EMAIL,
      adminPassword: process.env.ADMIN_PASSWORD,
      propertyStore,
      reservationStore,
      ratingStore,
      brokerStore,
      hashPassword: (password) => bcrypt.hash(password, 12),
      comparePassword: (password, passwordHash) => bcrypt.compare(password, passwordHash),
      uploadPropertyImage,
      clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
    }),
    userStore,
  };
}