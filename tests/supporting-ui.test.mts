import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AlertCard } from "../components/alerts/alert-card.tsx";
import { ImportResults } from "../components/csv/import-results.tsx";
import { CsvUploadField } from "../components/csv/upload-field.tsx";
import { LoginLayout } from "../components/auth/login-layout.tsx";

test("alert cards preserve global exact quantities, item link and episode UTC time", () => {
  const html = renderToStaticMarkup(createElement(AlertCard, { row: {
    id: "episode", startedAt: new Date("2026-12-02T09:00:00Z"), onHand: "999999999999999.998",
    item: { id: "item", name: "<script>item</script>", sku: "SKU", category: { name: "Hardware" },
      reorderLevel: "999999999999999.999", unitOfMeasure: "pieces" },
  } }));
  for (const text of ["Global stock", "999999999999999.998", "999999999999999.999",
    "all locations", "pieces", "2026-12-02T09:00:00.000Z", 'href="/stock/item"']) {
    assert.ok(html.includes(text), text);
  }
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /Dismiss/);
  const definitionList = html.match(/<dl\b[^>]*>([\s\S]*?)<\/dl>/)?.[1];
  assert.ok(definitionList);
  assert.equal((definitionList.match(/<dt\b/g) ?? []).length, 2);
  assert.equal((definitionList.match(/<dd\b/g) ?? []).length, 2);
  assert.ok(!definitionList.includes("Quantities in"), "Unit context belongs outside term/value groups");
});

test("item import result table preserves row errors, successes and escaped filenames", () => {
  const html = renderToStaticMarkup(createElement(ImportResults, { kind: "items", report: {
    fileName: "<script>.csv", error: null, message: "Processed",
    summary: { total: 2, created: 1, failed: 1 },
    results: [
      { row: 2, sku: "A", status: "created", message: "Item created.", itemId: "created-item" },
      { row: 3, sku: "B", status: "failed", message: "Category was not found." },
    ],
  } }));
  for (const text of ["Created", "Failed", "Category was not found.", 'href="/manager/items/created-item"', "2 rows processed"]) {
    assert.ok(html.includes(text), text);
  }
  assert.match(html, /&lt;script&gt;.csv/);
  assert.doesNotMatch(html, /<script>/);
  assert.equal((html.match(/scope="row"/g) ?? []).length, 2);
});

test("receipt results distinguish replay from new stock and preserve exact row quantities", () => {
  const html = renderToStaticMarkup(createElement(ImportResults, { kind: "receipts", report: {
    fileName: "receipts.csv", error: null, message: null,
    summary: { total: 3, recorded: 1, replayed: 1, failed: 1 },
    results: [
      { row: 2, sku: "A", location: "Site", quantity: "0.125", status: "recorded", message: "Receipt recorded.", itemId: "a" },
      { row: 3, sku: "B", location: "Site", quantity: "999999999999999.999", status: "replayed", message: "No duplicate was added.", itemId: "b" },
      { row: 4, sku: "C", location: "Other", quantity: "-1", status: "failed", message: "Enter a positive quantity." },
    ],
  } }));
  for (const text of ["Recorded", "Already recorded", "Failed", "0.125", "999999999999999.999",
    "No duplicate was added.", "Enter a positive quantity.", 'href="/stock/a"']) assert.ok(html.includes(text), text);
  assert.equal((html.match(/scope="row"/g) ?? []).length, 3);
});

test("import result panel remains absent before submission and honest for header-only files", () => {
  const report = { fileName: null, results: [], summary: null, error: null, message: null };
  assert.equal(renderToStaticMarkup(createElement(ImportResults, { kind: "items", report })), "");
  const html = renderToStaticMarkup(createElement(ImportResults, { kind: "items", report: {
    ...report, summary: { total: 0, created: 0, failed: 0 },
  } }));
  assert.match(html, /0 rows processed/);
  assert.match(html, /No data rows were found/);
});

test("CSV upload field uses native labelled file input with limits and pending lock", () => {
  const html = renderToStaticMarkup(createElement(CsvUploadField, {
    id: "receipts-csv", pending: true, description: "Required: sku, location, quantity.",
  }));
  for (const text of ['type="file"', 'name="file"', 'accept=".csv,text/csv"', "disabled",
    "512 KB", "1,000 data rows", "receipts-csv-help", 'for="receipts-csv"']) assert.ok(html.includes(text), text);
});

test("login layout preserves its supplied form region and does not offer public signup", () => {
  const html = renderToStaticMarkup(LoginLayout({ children: createElement("form", { "aria-label": "Sign in" }) }));
  assert.match(html, /aria-label="Sign in"/);
  assert.match(html, /Public registration is not available/);
  assert.match(html, /inventory manager/);
  assert.doesNotMatch(html, /href="\/sign-up"/);
});
