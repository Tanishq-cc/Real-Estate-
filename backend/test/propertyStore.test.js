import assert from "node:assert/strict";
import { test } from "node:test";
import { createPropertyStore } from "../src/createConfiguredApp.js";

test("property updates do not try to change MongoDB's immutable _id", async () => {
  const updates = [];
  const database = {
    collection(name) {
      assert.equal(name, "properties");
      return {
        async updateOne(...args) {
          updates.push(args);
        },
      };
    },
  };
  const store = createPropertyStore(database);
  const property = {
    id: 123,
    _id: "immutable-mongo-id",
    title: "Updated home",
  };

  await store.save(property);

  assert.deepEqual(updates, [[
    { id: 123 },
    { $set: { id: 123, title: "Updated home" } },
    { upsert: true },
  ]]);
  assert.equal(property._id, "immutable-mongo-id");
});
