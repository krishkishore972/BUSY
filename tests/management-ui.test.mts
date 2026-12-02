import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ManagementWorkspace, ManagementColumns } from "../components/management/workspace.tsx";
import { LocationList } from "../components/management/location-list.tsx";
import { ManagerItemList } from "../components/management/item-list.tsx";
import { ManagementError } from "../components/management/error-state.tsx";

test("management workspace renders one page heading, actions and responsive content", () => {
  const html = renderToStaticMarkup(ManagementWorkspace({
    title: "Locations", description: "Manage inventory sites.",
    actions: createElement("a", { href: "/manager/assignments" }, "Assign staff"),
    children: ManagementColumns({ children: [
      createElement("div", { key: "list" }, "Existing locations"),
      createElement("div", { key: "form" }, "Create location"),
    ] }),
  }));
  assert.equal((html.match(/<h1/g) ?? []).length, 1);
  for (const text of ["Management", "Locations", "Assign staff", "Existing locations", "Create location"]) {
    assert.ok(html.includes(text), text);
  }
  assert.match(html, /xl:grid-cols-/);
});

test("manager location cards preserve duplicate identities, UTC dates and escaped descriptions", () => {
  const html = renderToStaticMarkup(createElement(LocationList, { rows: [
    { id: "location-a", name: "Warehouse", description: "<script>not code</script>\nLine two", createdAt: new Date("2026-12-02T09:00:00Z") },
    { id: "location-b", name: "Warehouse", description: null, createdAt: new Date("2026-12-01T09:00:00Z") },
  ] }));
  assert.equal((html.match(/Warehouse/g) ?? []).length, 2);
  for (const text of ["location-a", "location-b", "No description", "Line two", "2026-12-02", "(UTC)"]) {
    assert.ok(html.includes(text), text);
  }
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  const empty = renderToStaticMarkup(createElement(LocationList, { rows: [] }));
  assert.match(empty, /No locations yet/);
});

test("manager item catalogue retains active and archived detail links without stock editing", () => {
  const base = { id: "active", name: "Cable", sku: "CAB-1", category: { name: "Electronics" }, archivedAt: null };
  const html = renderToStaticMarkup(createElement(ManagerItemList, {
    rows: [base, { ...base, id: "archived", archivedAt: new Date() }], filter: "all",
  }));
  for (const text of ["Active", "Archived", "CAB-1", "Electronics",
    'href="/manager/items/active"', 'href="/manager/items/archived"']) {
    assert.ok(html.includes(text), text);
  }
  assert.doesNotMatch(html, /<input/);
  const empty = renderToStaticMarkup(createElement(ManagerItemList, { rows: [], filter: "archived" }));
  assert.match(empty, /No archived items found/);
  assert.match(empty, /history preserved/);
});

test("management errors render accessible retry feedback without claiming records were deleted", () => {
  const html = renderToStaticMarkup(createElement(ManagementError, {
    title: "Unable to load items", description: "Existing items have not been removed.", reset: () => {},
  }));
  assert.match(html, /role="alert"/);
  assert.match(html, /Try again/);
  assert.match(html, /Existing items have not been removed/);
});
