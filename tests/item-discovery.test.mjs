import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { itemDiscoverySchema, parseItemDiscoverySearch, itemDiscoveryHref, escapeLike } from "../lib/validations/item-discovery.ts";
import { buildDiscoverySql, readItemDiscovery, DiscoveryFilterError } from "../lib/items/discovery.ts";

test("discovery defaults and legacy archive URLs remain usable", () => {
  assert.deepEqual(itemDiscoverySchema.parse({}), {
    q: "", categoryId: "", locationId: "", status: "active", lowStock: "", sort: "name", direction: "asc", page: 1,
  });
  assert.equal(parseItemDiscoverySearch({ archived: "true" }).parsed.data.status, "archived");
  assert.equal(parseItemDiscoverySearch({ archived: "true", status: "all" }).parsed.data.status, "all");
  assert.equal(itemDiscoverySchema.parse({ q: " Cable " }).q, "Cable");
  for (const page of ["bad", "0", "-1", "1.5", "1000001", ["2", "3"]]) {
    assert.equal(itemDiscoverySchema.parse({ page }).page, 1);
  }
});

test("invalid filters/sorts and repeated parameters are rejected rather than broadened", () => {
  for (const raw of [{ q: "x".repeat(201) }, { q: ["a", "b"] }, { categoryId: "bad" },
    { locationId: "bad" }, { status: "deleted" }, { lowStock: "false" }, { sort: "DROP TABLE item" },
    { direction: "ASC; DELETE" }, { categoryId: [randomUUID()] }]) {
    assert.equal(parseItemDiscoverySearch(raw).parsed.success, false);
  }
  const invalid = parseItemDiscoverySearch({ locationId: "invalid" });
  assert.equal(invalid.values.locationId, "invalid");
});

test("pagination URLs round-trip all filters including literal search", () => {
  const filters = itemDiscoverySchema.parse({
    q: "a & b%_\\'", categoryId: randomUUID(), locationId: randomUUID(),
    status: "all", lowStock: "true", sort: "onHand", direction: "desc", page: "2",
  });
  const href = itemDiscoveryHref(filters, 3);
  assert.deepEqual(parseItemDiscoverySearch(Object.fromEntries(new URL(href, "http://local").searchParams)).parsed.data,
    { ...filters, page: 3 });
  assert.equal(escapeLike("a%_\\'"), "a\\%\\_\\\\'");
});

test("discovery SQL parameterizes user values and allowlists numeric sorting", () => {
  const term = "%_\\' OR TRUE --";
  const categoryId = randomUUID();
  const locationId = randomUUID();
  for (const sort of ["name", "onHand", "reorderLevel"]) {
    for (const direction of ["asc", "desc"]) {
      const sql = buildDiscoverySql(itemDiscoverySchema.parse({ q: term, categoryId, locationId, sort, direction, lowStock: "true" }));
      const page = sql.page(20, 20);
      assert.ok(!page.text.includes(term));
      assert.ok(!page.text.includes(categoryId));
      assert.ok(!page.text.includes(locationId));
      assert.ok(page.values.includes(`%${escapeLike(term)}%`));
      assert.ok(page.values.includes(categoryId));
      assert.equal(page.values.filter((value) => value === locationId).length, 3);
      assert.match(page.text, /LEFT JOIN totals/);
      assert.match(page.text, /<= c\."reorderLevel"/);
      const expression = sort === "name" ? 'LOWER(m."name")' : `m."${sort}"`;
      assert.ok(page.text.includes(`ORDER BY ${expression} ${direction.toUpperCase()}, m."id" ASC`));
      assert.match(page.text, /LIMIT \$\d+ OFFSET \$\d+/);
    }
  }
});

test("discovery read clamps pages, uses count before bounded rows and preserves exact totals", async () => {
  const calls = [];
  const tx = { $queryRaw: async (sql) => {
    calls.push(sql);
    return calls.length === 1 ? [{ total: "21" }] : [{
      id: "item", name: "Cable", sku: "CAB", categoryName: "Cables", unitOfMeasure: "pieces",
      archivedAt: null, onHand: "1000000000000000.001", reorderLevel: "1.000",
    }];
  } };
  const result = await readItemDiscovery(tx, itemDiscoverySchema.parse({ page: "999" }));
  assert.equal(result.total, 21);
  assert.equal(result.page, 2);
  assert.equal(result.totalPages, 2);
  assert.deepEqual(calls[1].values.slice(-2), [20, 20]);
  assert.equal(result.rows[0].onHand, "1000000000000000.001");
  assert.equal(result.rows[0].reorderLevel, "1");
});

test("empty discovery has first page and malformed/stale filters never execute catalogue SQL", async () => {
  const result = await readItemDiscovery({ $queryRaw: async (sql) =>
    sql.text.includes("COUNT(*)") ? [{ total: "0" }] : [],
  }, itemDiscoverySchema.parse({ page: 99 }));
  assert.equal(result.page, 1);
  assert.equal(result.totalPages, 1);
  assert.equal(result.total, 0);
  for (const field of ["categoryId", "locationId"]) {
    await assert.rejects(() => readItemDiscovery({
      category: { findUnique: async () => null }, location: { findUnique: async () => null },
      $queryRaw: async () => assert.fail("Stale filter executed catalogue SQL"),
    }, itemDiscoverySchema.parse({ [field]: randomUUID() })),
    (error) => error instanceof DiscoveryFilterError && error.field === field);
  }
  await assert.rejects(() => readItemDiscovery({ $queryRaw: async () => assert.fail("Unsafe SQL") },
    { ...itemDiscoverySchema.parse({}), sort: "onHand; DELETE" }));
});

test("discovery count/query failures are not disguised as an empty list", async () => {
  await assert.rejects(() => readItemDiscovery({ $queryRaw: async () => [{ total: "9007199254740992" }] },
    itemDiscoverySchema.parse({})), /safe pagination/);
  await assert.rejects(() => readItemDiscovery({ $queryRaw: async () => { throw new Error("query failure"); } },
    itemDiscoverySchema.parse({})), /query failure/);
});
