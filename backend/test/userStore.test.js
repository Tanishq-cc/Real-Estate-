import assert from "node:assert/strict";
import { test } from "node:test";
import { createUserStore } from "../src/userStore.js";

test("uses parameterized MySQL queries for user lookups and creation", async () => {
  const queries = [];
  const users = [];
  const pool = {
    async execute(query, values = []) {
      queries.push({ query, values });
      if (query.startsWith("SELECT")) {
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
  assert.ok(queries.every(({ query }) => !query.includes("test@example.com")));
  assert.equal(queries[0].query.includes("CREATE TABLE IF NOT EXISTS users"), true);
});
