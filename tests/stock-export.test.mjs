import assert from "node:assert/strict";
import { test } from "node:test";
import { buildStockCsv, stockExportSql } from "../lib/stock/export.ts";

const row = {
  sku: "SKU-1",
  name: "Widget",
  category: "Hardware",
  unit: "pieces",
  reorderLevel: "5",
  itemId: "11111111-1111-4111-8111-111111111111",
  locationId: "22222222-2222-4222-8222-222222222222",
  location: "Warehouse",
  onHand: "10.125",
  archived: false,
};

test("stock export SQL includes every item/location pair and all ledger effects", () => {
  const sql = stockExportSql.text;
  assert.match(sql, /CROSS JOIN "location"/);
  assert.match(sql, /LEFT JOIN totals/);
  assert.match(sql, /COALESCE\(t\.quantity, 0::numeric\)/);
  assert.match(sql, /s\."sourceLocationId"/);
  assert.match(sql, /s\."destinationLocationId"/);
  assert.match(sql, /GROUP BY 1, 2/);
  assert.match(sql, /archivedAt" IS NOT NULL\) AS archived/);
  assert.ok(!/WHERE i\."archivedAt"/.test(sql), "Archived items must remain in the export");
});

test("stock CSV has stable headers, exact quantities, archived flags and CRLF rows", () => {
  const csv = buildStockCsv([row, { ...row, sku: "SKU-2", location: "Store", onHand: "-0.125", archived: true }]);
  const lines = csv.split("\r\n");
  assert.equal(lines[0], '"sku","name","category","unit_of_measure","reorder_level","item_id","location_id","location","on_hand","archived"');
  assert.equal(lines[1], '"SKU-1","Widget","Hardware","pieces",5,"11111111-1111-4111-8111-111111111111","22222222-2222-4222-8222-222222222222","Warehouse",10.125,false');
  assert.equal(lines[2], '"SKU-2","Widget","Hardware","pieces",5,"11111111-1111-4111-8111-111111111111","22222222-2222-4222-8222-222222222222","Store",-0.125,true');
  assert.equal(lines[3], "");
  assert.equal(buildStockCsv([]), `${lines[0]}\r\n`);
});

test("stock CSV quotes text and prevents spreadsheet formula execution", () => {
  const csv = buildStockCsv([{
    ...row,
    sku: "=HYPERLINK(\"https://example.invalid\")",
    name: "A, \"quoted\"\nname",
    category: "+SUM(A1)",
    unit: "-pieces",
    location: "@location",
  }]);
  const line = csv.split("\r\n")[1];
  assert.match(line, /^"'=HYPERLINK\(""https:\/\/example\.invalid""\)"/);
  assert.ok(line.includes('"A, ""quoted""\nname"'));
  assert.ok(line.includes('"\'+SUM(A1)"'));
  assert.ok(line.includes('"\'-pieces"'));
  assert.ok(line.includes('"\'@location"'));
});

test("stock CSV leaves non-numeric quantities quoted instead of treating them as numbers", () => {
  const csv = buildStockCsv([{ ...row, onHand: "=1+1" }]);
  assert.match(csv, /"'=1\+1",false\r\n$/);
});
