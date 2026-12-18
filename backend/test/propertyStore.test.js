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

test("broker profile changes and removal target only linked properties", async () => {
  const calls = [];
  const database = {
    collection(name) {
      assert.equal(name, "properties");
      return {
        async updateMany(...args) {
          calls.push(["updateMany", ...args]);
        },
        find(...args) {
          calls.push(["find", ...args]);
          return {
            async toArray() {
              return [{ id: 123 }, { id: 456 }];
            },
          };
        },
        async deleteMany(...args) {
          calls.push(["deleteMany", ...args]);
        },
      };
    },
  };
  const store = createPropertyStore(database);
  const broker = {
    name: "Updated Broker",
    email: "updated@example.com",
    phone: "+91-9999999999",
    company: "Updated Realty",
    license: "Updated License",
  };

  await store.updateBrokerProfile("old@example.com", broker);
  const propertyIds = await store.removeByBrokerEmail("updated@example.com");

  assert.deepEqual(propertyIds, [123, 456]);
  assert.deepEqual(calls, [
    [
      "updateMany",
      {
        $or: [
          { brokerEmail: "old@example.com" },
          { "broker.email": "old@example.com" },
        ],
      },
      {
        $set: {
          brokerEmail: "updated@example.com",
          broker,
        },
      },
    ],
    [
      "find",
      {
        $or: [
          { brokerEmail: "updated@example.com" },
          { "broker.email": "updated@example.com" },
        ],
      },
      { projection: { id: 1 } },
    ],
    [
      "deleteMany",
      {
        $or: [
          { brokerEmail: "updated@example.com" },
          { "broker.email": "updated@example.com" },
        ],
      },
    ],
  ]);
});
