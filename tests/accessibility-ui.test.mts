import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StockTable } from "../components/items/stock-table.tsx";
import { WeeklyVolume } from "../components/dashboard/weekly-volume.tsx";
import { ImportResults } from "../components/csv/import-results.tsx";

test("stock overflow region is named and keyboard-focusable", () => {
  const html = renderToStaticMarkup(createElement(StockTable, { rows: [] }));
  assert.match(html, /role="region" aria-label="Stock results table" tabindex="0"/);
  assert.match(html, /focus-visible:outline-/);
});

test("weekly graphic and exact data have independently focusable scroll regions", () => {
  const html = renderToStaticMarkup(createElement(WeeklyVolume, {
    series: { unit: "pieces", weeks: [{ week: "2026-11-30", receipts: "0", issues: "0" }] },
  }));
  assert.match(html, /role="region" aria-label="Weekly chart in pieces" tabindex="0"/);
  assert.match(html, /role="region" aria-label="Exact weekly quantities in pieces" tabindex="0"/);
});

test("import result overflow is keyboard-focusable and retains readable row status", () => {
  const html = renderToStaticMarkup(createElement(ImportResults, { kind: "items", report: {
    fileName: "test.csv", summary: { total: 1, created: 0, failed: 1 },
    results: [{ row: 2, sku: "A", status: "failed", message: "Category not found." }],
    error: null, message: null,
  } }));
  assert.match(html, /role="region" aria-label="Import result rows" tabindex="0"/);
  assert.match(html, /Failed/);
  assert.match(html, /Category not found/);
});
