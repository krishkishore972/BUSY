import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { demoCategories, demoItems } from "../lib/demo/catalog.ts";
import { seedDemoCatalog } from "../lib/demo/seed-catalog.ts";
import { itemSchema } from "../lib/validations/items.ts";
import { categorySchema } from "../lib/validations/categories.ts";

test("demo fixtures are valid, clearly marked and case-insensitively unique", () => {
  assert.equal(demoCategories.length, 4);
  assert.equal(demoItems.length, 12);
  assert.equal(new Set(demoItems.map((item) => item.sku.toLowerCase())).size, 12);
  for (const name of demoCategories) categorySchema.parse({ name });
  for (const { category, ...item } of demoItems) {
    assert.ok(demoCategories.includes(category));
    assert.match(item.sku, /^DEMO-/);
    assert.match(item.name, /^Demo /);
    itemSchema.parse({ ...item, categoryId: randomUUID() });
  }
});

test("demo seed is add-only and reruns never change existing categories or items", async () => {
  const categories = new Map();
  const items = new Map();
  const repository = {
    findCategory: async (name) => categories.get(name.toLowerCase()) ?? null,
    createCategory: async (name) => {
      const value = { id: randomUUID() };
      categories.set(name.toLowerCase(), value);
      return { ...value, created: true };
    },
    findItem: async (sku) => items.get(sku.toLowerCase()) ?? null,
    createItem: async (input) => {
      items.set(input.sku.toLowerCase(), { ...input, id: randomUUID() });
      return { created: true };
    },
  };
  assert.deepEqual(await seedDemoCatalog(repository),
    { categoriesCreated: 4, categoriesSkipped: 0, itemsCreated: 12, itemsSkipped: 0 });
  items.get(demoItems[0].sku.toLowerCase()).name = "Owner changed this name";
  const snapshot = JSON.stringify([...items]);
  assert.deepEqual(await seedDemoCatalog(repository),
    { categoriesCreated: 0, categoriesSkipped: 4, itemsCreated: 0, itemsSkipped: 12 });
  assert.equal(JSON.stringify([...items]), snapshot);
});

test("demo seed accounts for concurrent duplicates and stops on unexpected failures", async () => {
  assert.deepEqual(await seedDemoCatalog({
    findCategory: async () => null, createCategory: async () => ({ id: randomUUID(), created: false }),
    findItem: async () => null, createItem: async () => ({ created: false }),
  }), { categoriesCreated: 0, categoriesSkipped: 4, itemsCreated: 0, itemsSkipped: 12 });
  await assert.rejects(() => seedDemoCatalog({
    findCategory: async () => { throw new Error("lookup failed"); },
    createCategory: async () => assert.fail("Unexpected write"),
    findItem: async () => assert.fail("Unexpected lookup"), createItem: async () => assert.fail("Unexpected write"),
  }), /lookup failed/);
});
