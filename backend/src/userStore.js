import { MongoClient, ObjectId } from "mongodb";

const OBJECT_ID_HEX_PATTERN = /^[0-9a-fA-F]{24}$/;

export async function createUserStore(config, providedClient) {
  const client =
    providedClient ||
    new MongoClient(config.uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
    });

  let users;
  let pendingSignups;
  let db;

  try {
    await client.connect();
    db = config.database ? client.db(config.database) : client.db();

    users = db.collection("users");
    pendingSignups = db.collection("pending_signups");

    await users.createIndex({ email: 1 }, { unique: true });
  } catch (error) {
    if (!providedClient) {
      await client.close().catch(() => {});
    }
    throw error;
  }

  return {
    database: db,
    async listUsers() {
      return db.collection("users").find(
        {},
        { projection: { name: 1, email: 1, createdAt: 1 } }
      ).sort({ createdAt: -1 }).toArray();
    },
    async findByEmail(email) {
      const doc = await users.findOne(
        { email },
        { projection: { name: 1, email: 1 } }
      );
      if (!doc) {
        return undefined;
      }
      return {
        id: doc._id.toString(),
        name: doc.name,
        email: doc.email,
      };
    },
    async findCredentialsByEmail(email) {
      const doc = await users.findOne(
        { email },
        { projection: { name: 1, email: 1, passwordHash: 1 } }
      );
      if (!doc) {
        return undefined;
      }
      return {
        id: doc._id.toString(),
        name: doc.name,
        email: doc.email,
        passwordHash: doc.passwordHash,
      };
    },
    async findById(id) {
      const hexId = id instanceof ObjectId ? id.toString() : id;
      if (typeof hexId !== "string" || !OBJECT_ID_HEX_PATTERN.test(hexId)) {
        return undefined;
      }
      const doc = await users.findOne(
        { _id: ObjectId.createFromHexString(hexId) },
        { projection: { name: 1, email: 1 } }
      );
      if (!doc) {
        return undefined;
      }
      return {
        id: doc._id.toString(),
        name: doc.name,
        email: doc.email,
      };
    },
    async findPendingSignup(email) {
      const doc = await pendingSignups.findOne({ _id: email });
      if (!doc) {
        return undefined;
      }
      return {
        email: doc.email,
        name: doc.name,
        passwordHash: doc.passwordHash,
        otpHash: Buffer.from(doc.otpHash, "base64"),
        expiresAt: Number(doc.expiresAt),
        resendAt: Number(doc.resendAt),
        attempts: Number(doc.attempts),
      };
    },
    async savePendingSignup(signup) {
      const result = await pendingSignups.updateOne(
        { _id: signup.email },
        {
          $set: {
            email: signup.email,
            name: signup.name,
            passwordHash: signup.passwordHash,
            otpHash: Buffer.from(signup.otpHash).toString("base64"),
            expiresAt: Number(signup.expiresAt),
            resendAt: Number(signup.resendAt),
            attempts: Number(signup.attempts),
          },
        },
        { upsert: true }
      );
      return [
        {
          affectedRows: result.upsertedCount + result.modifiedCount,
        },
      ];
    },
    async deletePendingSignup(email, otpHash) {
      const filter = otpHash
        ? { _id: email, otpHash: Buffer.from(otpHash).toString("base64") }
        : { _id: email };
      const result = await pendingSignups.deleteOne(filter);
      return [{ affectedRows: result.deletedCount }];
    },
    async incrementPendingSignupAttempts(email) {
      const result = await pendingSignups.updateOne(
        { _id: email },
        { $inc: { attempts: 1 } }
      );
      return result.matchedCount;
    },
    async create(user) {
      const result = await users.insertOne({
        name: user.name,
        email: user.email,
        passwordHash: user.passwordHash,
        emailVerified: true,
        createdAt: new Date(),
      });
      return [{ insertId: result.insertedId.toString(), affectedRows: 1 }];
    },
    close() {
      return client.close();
    },
  };
}