import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StockTable } from "../components/items/stock-table.tsx";
import { LocationBalances } from "../components/items/location-balances.tsx";
import { MovementHistory } from "../components/items/movement-history.tsx";
import { ItemTimeline } from "../components/items/item-timeline.tsx";
import { PaginationNav } from "../components/pagination-nav.tsx";
import { ItemDiscoveryForm } from "../components/items/discovery-form.tsx";

test("stock table uses exact decimal comparisons and preserves archived and zero states", () => {
  const base = { name: "Cable <script>", sku: "SKU-1", categoryName: "Hardware",
    unitOfMeasure: "pieces", archivedAt: null, reorderLevel: "999999999999999.998" };
  const html = renderToStaticMarkup(createElement(StockTable, { rows: [
    { ...base, id: "above", onHand: "999999999999999.999" },
    { ...base, id: "equal", onHand: "999999999999999.998" },
    { ...base, id: "archived", onHand: "0", archivedAt: new Date() },
    { ...base, id: "zero", onHand: "0", reorderLevel: "0" },
  ] }));
  assert.equal((html.match(/At \/ below reorder/g) ?? []).length, 2);
  assert.match(html, /999999999999999.999/);
  assert.match(html, /Archived/);
  assert.match(html, /Active/);
  assert.match(html, /href="\/stock\/above"/);
  assert.match(html, /Cable &lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test("location balances disambiguate duplicate names and show exact zero/fractional stock", () => {
  const html = renderToStaticMarkup(createElement(LocationBalances, {
    unit: "litres",
    positions: [{ id: "site-a", name: "Same site", quantity: "0" }, { id: "site-b", name: "Same site", quantity: "0.125" }],
  }));
  for (const text of ["site-a", "site-b", "0.125", "litres"]) assert.ok(html.includes(text));
  assert.equal((html.match(/Same site/g) ?? []).length, 2);
  const empty = renderToStaticMarkup(createElement(LocationBalances, { positions: [], unit: "pieces" }));
  assert.match(empty, /No locations yet/);
});

test("movement history retains transfer endpoints, actor, UTC timestamp and adjustment reason", () => {
  const base = {
    id: "transfer", itemId: "item", kind: "TRANSFER" as const, quantity: "1.125",
    recordedById: "actor", recordedBy: { id: "actor", name: "Warehouse staff" },
    locationId: null, sourceLocationId: "site-a", destinationLocationId: "site-b",
    location: null, source: { id: "site-a", name: "Same site" },
    destination: { id: "site-b", name: "Same site" }, reason: null,
    recordedAt: new Date("2026-12-02T09:00:00Z"), requestId: "request",
  };
  const html = renderToStaticMarkup(createElement(MovementHistory, {
    unit: "pieces", rows: [base, { ...base, id: "adjustment", kind: "ADJUSTMENT",
      quantity: "-0.125", reason: "Count\ncorrection", locationId: "site-a",
      location: base.source, sourceLocationId: null, destinationLocationId: null, source: null, destination: null }],
  }));
  for (const text of ["Transfer", "Adjustment", "site-a", "site-b", "1.125", "-0.125",
    "Warehouse staff", "2026-12-02T09:00:00.000Z", "Count\ncorrection"]) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /<button/);
  const empty = renderToStaticMarkup(createElement(MovementHistory, { rows: [], unit: "pieces" }));
  assert.match(empty, /No movements recorded yet/);
});

test("history pagination preserves independent page query and disables unavailable directions", () => {
  const html = renderToStaticMarkup(createElement(PaginationNav, {
    label: "Movement history pagination", page: 1, totalPages: 3,
    previousHref: "?page=0&historyPage=2", nextHref: "?page=2&historyPage=2",
  }));
  assert.match(html, /aria-label="Movement history pagination"/);
  assert.match(html, /href="\?page=2&amp;historyPage=2"/);
  assert.doesNotMatch(html, /href="\?page=0/);
  assert.match(html, /disabled/);
});

test("item timeline keeps permanent notes and old/new payloads escaped", () => {
  const event = { id: "note", itemId: "item", kind: "NOTE" as const, actorId: "actor",
    fieldName: null, oldValue: null, newValue: null, noteText: "<script>note</script>\nsecond line",
    createdAt: new Date("2026-12-02T09:00:00Z"), actor: { name: "Manager" } };
  const html = renderToStaticMarkup(createElement(ItemTimeline, {
    history: { total: 2, page: 1, totalPages: 1, rows: [event, {
      ...event, id: "change", kind: "FIELD_CHANGED", fieldName: "name",
      oldValue: "Old", newValue: "New", noteText: null,
    }] },
    previousHref: "?historyPage=0", nextHref: "?historyPage=2",
  }));
  for (const text of ["Old value", "New value", "Manager", "second line", "UTC"]) assert.ok(html.includes(text));
  assert.match(html, /&lt;script&gt;note&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test("discovery form remains a server-search GET form with all filters and validation messages", () => {
  const html = renderToStaticMarkup(createElement(ItemDiscoveryForm, {
    values: { q: "Cable", categoryId: "", locationId: "", status: "active", lowStock: "", sort: "name", direction: "asc" },
    errors: { q: ["Try a shorter search."] },
    categories: [{ id: "category", name: "Hardware" }],
    locations: [{ id: "site-a", name: "Same site" }, { id: "site-b", name: "Same site" }],
  }));
  assert.match(html, /action="\/stock"/);
  for (const field of ["q", "categoryId", "locationId", "status", "lowStock", "sort", "direction"]) {
    assert.ok(html.includes(`name="${field}"`), field);
  }
  assert.match(html, /Try a shorter search/);
  assert.match(html, /Zero-stock items are included/);
  assert.match(html, /site-a/);
  assert.match(html, /site-b/);
});
