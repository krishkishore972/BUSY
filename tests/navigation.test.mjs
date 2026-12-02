import assert from "node:assert/strict";
import { test } from "node:test";
import { isActiveRoute, navigationForRole } from "../lib/navigation.ts";

test("workspace navigation exposes management links only to managers", () => {
  assert.equal(navigationForRole("MANAGER").length, 8);
  for (const role of ["STAFF", "", "unknown"]) {
    assert.deepEqual(navigationForRole(role).map((entry) => entry.href), ["/", "/stock", "/alerts"]);
  }
});

test("active navigation matches nested routes without prefix collisions", () => {
  assert.equal(isActiveRoute("/", "/"), true);
  assert.equal(isActiveRoute("/stock", "/"), false);
  assert.equal(isActiveRoute("/stock/item-id", "/stock"), true);
  assert.equal(isActiveRoute("/stock/import", "/stock"), true);
  assert.equal(isActiveRoute("/stockroom", "/stock"), false);
  assert.equal(isActiveRoute("/manager/items/import", "/manager/items"), true);
  assert.equal(isActiveRoute("/manager/categories", "/manager/items"), false);
});
