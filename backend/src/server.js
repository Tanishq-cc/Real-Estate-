import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import { createApp } from "./app.js";
import { createUserStore } from "./userStore.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const requiredEnvironment = [
  "OTP_SECRET",
  "SESSION_SECRET",
  "SMTP_HOST",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM",
  "MYSQL_HOST",
  "MYSQL_DATABASE",
  "MYSQL_USER",
  "MYSQL_PASSWORD",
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

const port = Number(process.env.PORT || 4000);
const smtpPort = Number(process.env.SMTP_PORT || 587);
const mysqlPort = Number(process.env.MYSQL_PORT || 3306);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port.");
}
if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
  throw new Error("SMTP_PORT must be a valid TCP port.");
}
if (!Number.isInteger(mysqlPort) || mysqlPort < 1 || mysqlPort > 65535) {
  throw new Error("MYSQL_PORT must be a valid TCP port.");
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
  host: process.env.MYSQL_HOST,
  port: mysqlPort,
  database: process.env.MYSQL_DATABASE,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
});
const app = createApp({
  userStore,
  mailer: {
    sendMail(message) {
      return mailer.sendMail({ from: process.env.SMTP_FROM, ...message });
    },
  },
  otpSecret: process.env.OTP_SECRET,
  sessionSecret: process.env.SESSION_SECRET,
  hashPassword: (password) => bcrypt.hash(password, 12),
  comparePassword: (password, passwordHash) => bcrypt.compare(password, passwordHash),
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
});
const server = createServer(app);

server.listen(port, () => {
  console.log(`EstateHub backend listening on port ${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => {
      userStore.close().then(() => process.exit(0));
    });
  });
}
