import assert from "node:assert/strict";
import { test } from "node:test";
import { readAssignments } from "../lib/assignments/read-assignments.ts";

test("assignment page resolves users/sites sequentially and preserves distinct identities and ordering", async () => {
  let busy = false;
  const calls = [];
  const query = (name, result) => async (args) => {
    assert.equal(busy, false);
    busy = true;
    if (name === "rows") {
      assert.equal(args.take, 20);
      assert.equal(args.skip, 0);
      assert.equal(args.select.user, undefined);
      assert.equal(args.select.assignedBy, undefined);
      assert.deepEqual(args.orderBy, [{ assignedAt: "desc" }, { userId: "desc" }, { locationId: "desc" }]);
    }
    await new Promise((resolve) => setImmediate(resolve));
    calls.push(name);
    busy = false;
    return result;
  };
  const assignedAt = new Date();
  const page = await readAssignments({
    locationAssignment: {
      count: query("count", 2),
      findMany: query("rows", [
        { userId: "staff", assignedById: "manager", locationId: "a", assignedAt },
        { userId: "staff", assignedById: "manager", locationId: "b", assignedAt },
      ]),
    },
    user: { findMany: query("users", [
      { id: "staff", name: "Staff", email: "staff@example.invalid", role: "STAFF", isActive: false },
      { id: "manager", name: "Manager", email: "manager@example.invalid", role: "MANAGER", isActive: true },
    ]) },
    location: { findMany: query("locations", [{ id: "a", name: "Same" }, { id: "b", name: "Same" }]) },
  }, 1);
  assert.deepEqual(calls, ["count", "rows", "users", "locations"]);
  assert.deepEqual(page.rows.map((row) => row.locationId), ["a", "b"]);
  assert.equal(page.rows[0].user.isActive, false);
  assert.deepEqual(page.rows[0].assignedBy, { name: "Manager" });
  assert.equal(page.rows[0].assignedAt, assignedAt);
});

test("empty assignment page does not query related tables", async () => {
  const result = await readAssignments({
    locationAssignment: { count: async () => 0, findMany: async () => [] },
  }, 1);
  assert.equal(result.total, 0);
  assert.deepEqual(result.rows, []);
});
