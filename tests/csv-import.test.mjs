import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { CsvError, parseCsv, requireHeaders } from "../lib/csv/parse.ts";
import { importItems } from "../lib/items/import.ts";
import { ItemError } from "../lib/items/errors.ts";
import { deterministicRequestId, importReceipts } from "../lib/stock/import-receipts.ts";
import { StockError } from "../lib/stock/errors.ts";

const actorId = randomUUID();
const categoryId = randomUUID();

function itemPrisma() {
  return { category: { findMany: async () => [{ id: categoryId, name: "Hardware" }] } };
}

const itemHeader = "sku,name,description,unit_of_measure,reorder_level,category";

test("CSV parsing handles quotes, commas, newlines, BOM and CRLF", () => {
  const { headers, rows } = parseCsv(
    '\uFEFFsku,name\r\nA-1,"Bolt, ""heavy""\nsteel",x\r\n',
  );
  assert.deepEqual(headers, ["sku", "name"]);
  assert.deepEqual(rows, [{ rowNumber: 2, values: ["A-1", 'Bolt, "heavy"\nsteel', "x"] }]);
});

test("CSV parsing rejects malformed files and enforces the row limit", () => {
  assert.throws(() => parseCsv(""), CsvError);
  assert.throws(() => parseCsv('sku\n"unclosed'), /Unclosed quoted field/);
  assert.throws(() => parseCsv('sku\n"a"b'), /Unexpected character after a closing quote/);
  assert.throws(() => parseCsv("sku\n\u0000"), /binary data/);
  const tooMany = ["sku", ...Array.from({ length: 1_001 }, (_, index) => `S-${index}`)].join("\n");
  assert.throws(() => parseCsv(tooMany), /at most 1000 data rows/);
});

test("CSV headers are case-insensitive, unique and closed to unknown columns", () => {
  assert.deepEqual(requireHeaders(["SKU", "Name"], ["sku", "name"]), { sku: 0, name: 1 });
  assert.throws(() => requireHeaders(["sku", "sku"], ["sku"]), /Duplicate CSV column/);
  assert.throws(() => requireHeaders(["sku", "extra"], ["sku"]), /Unknown CSV column/);
  assert.throws(() => requireHeaders(["sku"], ["sku", "name"]), /Missing CSV column\(s\): name/);
  assert.throws(() => requireHeaders(["sku", " "], ["sku"]), /Every CSV column needs a header/);
});

test("item import creates valid rows, matches categories case-insensitively and continues after failures", async () => {
  const created = [];
  const csv = [
    itemHeader,
    `A-1,Bolt,Steel,pieces,25,hardware`,
    `B-2,,"",pieces,0,Hardware`,
    `C-3,Washer,Steel,pieces,5,Unknown`,
    `D-4,Duplicate,Steel,pieces,5,Hardware`,
    `E-5,Nut,Steel,pieces,5,Hardware`,
  ].join("\r\n");
  const report = await importItems(itemPrisma(), actorId, csv, {
    create: async (input) => {
      if (input.sku === "D-4") throw new ItemError("DUPLICATE");
      created.push(input);
      return { id: `id-${input.sku}` };
    },
  });
  assert.deepEqual(created.map((input) => input.sku), ["A-1", "E-5"]);
  assert.equal(created[0].categoryId, categoryId);
  assert.equal(created[0].reorderLevel, "25");
  assert.deepEqual(report.summary, { total: 5, created: 2, failed: 3 });
  assert.equal(report.results[1].status, "failed");
  assert.match(report.results[1].message, /Name: Enter an item name/);
  assert.match(report.results[2].message, /Category "Unknown" was not found/);
  assert.match(report.results[3].message, /already exists/i);
  assert.equal(report.results[4].itemId, "id-E-5");
});

test("item import reports row structure, empty rows and unexpected row failures", async () => {
  const csv = [
    itemHeader,
    `A-1,Bolt,Steel,pieces,25,Hardware,extra`,
    `,,,,,`,
    `A-3,Bolt,Steel,pieces,1e2,Hardware`,
    `A-4,Bolt,Steel,pieces,5,Hardware`,
  ].join("\n");
  const report = await importItems(itemPrisma(), actorId, csv, {
    create: async () => { throw new Error("database offline"); },
  });
  assert.equal(report.summary.failed, 4);
  assert.match(report.results[0].message, /has 7 columns; expected 6/);
  assert.match(report.results[1].message, /Row is empty/);
  assert.match(report.results[2].message, /Reorder level:/);
  assert.match(report.results[3].message, /Unable to import this row/);
});

test("item import rejects a structurally invalid file before any row is created", async () => {
  let calls = 0;
  await assert.rejects(
    importItems(itemPrisma(), actorId, "sku,name\nA-1,Bolt", { create: async () => { calls++; return { id: "x" }; } }),
    /Missing CSV column\(s\)/,
  );
  assert.equal(calls, 0);
});

const itemId = randomUUID();
const warehouseId = randomUUID();
const storeId = randomUUID();

function receiptPrisma(
  items = [{ id: itemId, sku: "BOLT-10", archivedAt: null }],
  locations = [{ id: warehouseId, name: "Warehouse" }, { id: storeId, name: "Store" }],
) {
  return {
    item: { findMany: async () => items },
    location: { findMany: async () => locations },
  };
}

const receiptHeader = "sku,location,quantity";

test("receipt import records rows with stable per-form request IDs", async () => {
  const seen = [];
  const csv = `${receiptHeader}\nbolt-10,warehouse,10.5\nBOLT-10,warehouse,10.5\n`;
  const first = await importReceipts(receiptPrisma(), actorId, csv, randomUUID(), {
    record: async (input) => { seen.push(input); return { id: `m-${seen.length}`, itemId, replayed: false }; },
  });
  assert.deepEqual(first.summary, { total: 2, recorded: 2, replayed: 0, failed: 0 });
  assert.equal(seen[0].locationId, warehouseId, "Unique case-insensitive name match is accepted");
  assert.notEqual(seen[0].requestId, seen[1].requestId, "Identical payloads on different rows stay distinct");
  assert.match(seen[0].requestId, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

  const importId = randomUUID();
  const second = await importReceipts(receiptPrisma(), actorId, `${receiptHeader}\nBOLT-10,warehouse,3\n`, importId, {
    record: async (input) => { seen.push(input); return { id: "m-3", itemId, replayed: true }; },
  });
  assert.deepEqual(second.summary, { total: 1, recorded: 0, replayed: 1, failed: 0 });
  assert.equal(second.results[0].status, "replayed");
  assert.equal(
    deterministicRequestId(importId, 2, `${itemId}:${warehouseId}:3`),
    deterministicRequestId(importId, 2, `${itemId}:${warehouseId}:3`),
  );
});

test("receipt import requires location_id for duplicate names and honours explicit IDs", async () => {
  const duplicateId = randomUUID();
  const csv = [
    receiptHeader + ",location_id,request_id",
    `BOLT-10,Warehouse,5,,`,
    `BOLT-10,Store,5,${storeId},`,
    `BOLT-10,Warehouse,5,${warehouseId},`,
    `BOLT-10,Store,5,${warehouseId},`,
  ].join("\n");
  const seen = [];
  const report = await importReceipts(receiptPrisma(undefined, [
    { id: warehouseId, name: "Warehouse" },
    { id: duplicateId, name: "Warehouse" },
    { id: storeId, name: "Store" },
  ]), actorId, csv, randomUUID(), {
    record: async (input) => { seen.push(input); return { id: "m", itemId, replayed: false }; },
  });
  assert.equal(report.summary.failed, 2);
  assert.match(report.results[0].message, /Multiple locations have this name/);
  assert.match(report.results[3].message, /does not match location_id/);
  assert.equal(seen.length, 2);
  assert.equal(seen[0].locationId, storeId);
  assert.equal(seen[1].locationId, warehouseId);
});

test("receipt import reports per-row domain failures and continues", async () => {
  const csv = [
    receiptHeader,
    `MISSING,Warehouse,5`,
    `BOLT-10,Nowhere,5`,
    `BOLT-10,Warehouse,-5`,
    `BOLT-10,Warehouse,0`,
    `BOLT-10,Warehouse,2`,
    `BOLT-10,Warehouse,3`,
  ].join("\n");
  const report = await importReceipts(receiptPrisma(), actorId, csv, randomUUID(), {
    record: async (input) => {
      if (input.quantity === "2") throw new StockError("INSUFFICIENT");
      if (input.quantity === "3") throw new StockError("ARCHIVED");
      return { id: "m", itemId, replayed: false };
    },
  });
  assert.equal(report.summary.failed, 6);
  assert.match(report.results[0].message, /SKU "MISSING" was not found/);
  assert.match(report.results[1].message, /Location "Nowhere" was not found/);
  assert.match(report.results[2].message, /Quantity: Enter a positive quantity/);
  assert.match(report.results[3].message, /Quantity: Enter a positive quantity/);
  assert.match(report.results[4].message, /Insufficient stock/i);
  assert.match(report.results[5].message, /archived/i);
});

test("receipt import rejects invalid files and empty uploads without recording", async () => {
  let calls = 0;
  await assert.rejects(
    importReceipts(receiptPrisma(), actorId, "sku,quantity\nA,1", randomUUID(), {
      record: async () => { calls++; return { id: "m", itemId, replayed: false }; },
    }),
    /Missing CSV column\(s\): location/,
  );
  const empty = await importReceipts(receiptPrisma(), actorId, receiptHeader, randomUUID(), {
    record: async () => { calls++; return { id: "m", itemId, replayed: false }; },
  });
  assert.deepEqual(empty.summary, { total: 0, recorded: 0, replayed: 0, failed: 0 });
  assert.equal(calls, 0);
});
