import assert from "node:assert/strict";
import { test } from "node:test";
import { createUserStore } from "../src/userStore.js";

test("uses parameterized MySQL queries for user lookups and creation", async () => {
  const queries = [];
  const users = [];
  const pending = new Map();
  const pool = {
    async execute(query, values = []) {
      queries.push({ query, values });
      if (query.startsWith("SELECT")) {
        if (query.includes("FROM pending_signups")) {
          const signup = pending.get(values[0]);
          return [signup ? [{ ...signup }] : []];
        }
        const foundUser = users.find((user) => {
          if (query.includes("WHERE id = ?")) {
            return user.id === values[0];
          }
          return user.email === values[0];
        });
        if (!foundUser) {
          return [[]];
        }
        const row = {
          id: foundUser.id,
          name: foundUser.name,
          email: foundUser.email,
        };
        if (query.includes("password_hash AS passwordHash")) {
          row.passwordHash = foundUser.passwordHash;
        }
        return [[row]];
      }
      if (query.includes("INSERT INTO pending_signups")) {
        pending.set(values[0], {
          email: values[0],
          name: values[1],
          passwordHash: values[2],
          otpHash: values[3],
          expiresAt: values[4],
          resendAt: values[5],
          attempts: values[6],
        });
        return [{ affectedRows: 1 }];
      }
      if (query.startsWith("UPDATE pending_signups")) {
        const signup = pending.get(values[0]);
        if (signup) {
          signup.attempts += 1;
          return [{ affectedRows: 1 }];
        }
        return [{ affectedRows: 0 }];
      }
      if (query.startsWith("DELETE FROM pending_signups")) {
        const signup = pending.get(values[0]);
        if (signup && (!values[1] || signup.otpHash.equals(values[1]))) {
          pending.delete(values[0]);
          return [{ affectedRows: 1 }];
        }
        return [{ affectedRows: 0 }];
      }
      if (query.startsWith("INSERT")) {
        users.push({
          id: users.length + 1,
          name: values[0],
          email: values[1],
          passwordHash: values[2],
        });
        return [{ insertId: users.length }];
      }
      return [{}];
    },
    async end() {},
  };
  const store = await createUserStore({}, pool);

  await store.create({
    name: "Test User",
    email: "test@example.com",
    passwordHash: "hashed-password",
  });

  assert.deepEqual(await store.findByEmail("test@example.com"), {
    id: 1,
    name: "Test User",
    email: "test@example.com",
  });
  assert.deepEqual(await store.findCredentialsByEmail("test@example.com"), {
    id: 1,
    name: "Test User",
    email: "test@example.com",
    passwordHash: "hashed-password",
  });
  assert.deepEqual(await store.findById(1), {
    id: 1,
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
  assert.ok(queries.every(({ query }) => !query.includes("test@example.com")));
  assert.ok(queries.some(({ query }) => query.includes("CREATE TABLE IF NOT EXISTS users")));
  assert.ok(queries.some(({ query }) => query.includes("CREATE TABLE IF NOT EXISTS pending_signups")));
});
