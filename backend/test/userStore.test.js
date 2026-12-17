import assert from "node:assert/strict";
import { test } from "node:test";
import { ObjectId } from "mongodb";
import { createUserStore } from "../src/userStore.js";

test("uses MongoDB collections for user and pending-signup operations", async () => {
  const users = new Map();
  const pending = new Map();
  const usersCollection = {
    async createIndex() {},
    async findOne(filter) {
      if (filter.email) {
        return users.get(filter.email);
      }
      return [...users.values()].find((user) => user._id.equals(filter._id));
    },
    async insertOne(document) {
      if (users.has(document.email)) {
        const error = new Error("Duplicate email");
        error.code = 11000;
        throw error;
      }
      const inserted = { ...document, _id: new ObjectId() };
      users.set(document.email, inserted);
      return { insertedId: inserted._id };
    },
  };
  const pendingCollection = {
    async findOne(filter) {
      return pending.get(filter._id);
    },
    async updateOne(filter, update, options = {}) {
      let document = pending.get(filter._id);
      if (!document && options.upsert) {
        document = { _id: filter._id };
      }
      if (!document) {
        return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
      }
      if (update.$set) {
        Object.assign(document, update.$set);
      }
      if (update.$inc) {
        document.attempts += update.$inc.attempts;
      }
      pending.set(filter._id, document);
      return {
        matchedCount: 1,
        modifiedCount: 1,
        upsertedCount: options.upsert && document._id === filter._id ? 1 : 0,
      };
    },
    async deleteOne(filter) {
      const document = pending.get(filter._id);
      if (!document || (filter.otpHash && document.otpHash !== filter.otpHash)) {
        return { deletedCount: 0 };
      }
      pending.delete(filter._id);
      return { deletedCount: 1 };
    },
  };
  const client = {
    async connect() {},
    db(database) {
      assert.equal(database, "estatehub");
      return {
        collection(name) {
          return name === "users" ? usersCollection : pendingCollection;
        },
      };
    },
    async close() {},
  };
  const store = await createUserStore(
    { database: "estatehub" },
    client
  );

  await store.create({
    name: "Test User",
    email: "test@example.com",
    passwordHash: "hashed-password",
  });

  assert.deepEqual(await store.findByEmail("test@example.com"), {
    id: users.get("test@example.com")._id.toString(),
    name: "Test User",
    email: "test@example.com",
  });
  assert.deepEqual(await store.findCredentialsByEmail("test@example.com"), {
    id: users.get("test@example.com")._id.toString(),
    name: "Test User",
    email: "test@example.com",
    passwordHash: "hashed-password",
  });
  assert.deepEqual(await store.findById(users.get("test@example.com")._id), {
    id: users.get("test@example.com")._id.toString(),
    name: "Test User",
    email: "test@example.com",
  });
  const otpHash = Buffer.alloc(32, 7);
  await store.savePendingSignup({
    email: "pending@example.com",
    name: "Pending User",
    passwordHash: "hashed-password",
    otpHash,
    expiresAt: 123456,
    resendAt: 123400,
    attempts: 0,
  });
  const pendingSignup = await store.findPendingSignup("pending@example.com");
  assert.equal(pendingSignup.name, "Pending User");
  assert.deepEqual(pendingSignup.otpHash, otpHash);
  assert.equal(pendingSignup.expiresAt, 123456);
  assert.equal(await store.incrementPendingSignupAttempts("pending@example.com"), 1);
  assert.equal(
    (await store.findPendingSignup("pending@example.com")).attempts,
    1
  );
  await store.deletePendingSignup("pending@example.com", otpHash);
  assert.equal(await store.findPendingSignup("pending@example.com"), undefined);
  await assert.rejects(
    store.create({
      name: "Duplicate",
      email: "test@example.com",
      passwordHash: "another-password",
    }),
    (error) => error.code === 11000
  );
});
