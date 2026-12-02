import assert from "node:assert/strict";
import { test } from "node:test";
import { readMovementHistory } from "../lib/stock/read-history.ts";

test("movement history batches relations sequentially without Prisma includes", async () => {
  let busy = false;
  const calls = [];
  const query = (name, result) => async (args) => {
    assert.equal(busy, false, `Overlapping ${name} query`);
    assert.equal(args.include, undefined);
    busy = true;
    await new Promise((resolve) => setImmediate(resolve));
    calls.push(name);
    busy = false;
    return result;
  };
  const rows = [
    { id: "receipt", recordedById: "u", locationId: "a", sourceLocationId: null, destinationLocationId: null },
    { id: "transfer", recordedById: "u", locationId: null, sourceLocationId: "a", destinationLocationId: "b" },
  ];
  const tx = {
    stockMovement: { count: query("count", 2), findMany: query("movements", rows) },
    user: { findMany: query("users", [{ id: "u", name: "Recorder" }]) },
    location: { findMany: query("locations", [{ id: "a", name: "Same" }, { id: "b", name: "Same" }]) },
  };
  const result = await readMovementHistory(tx, "item", 1);
  assert.deepEqual(calls, ["count", "movements", "users", "locations"]);
  assert.equal(result.total, 2);
  assert.equal(result.rows[0].recordedBy.name, "Recorder");
  assert.equal(result.rows[0].location.id, "a");
  assert.equal(result.rows[0].source, null);
  assert.equal(result.rows[1].location, null);
  assert.equal(result.rows[1].source.id, "a");
  assert.equal(result.rows[1].destination.id, "b");
});

test("empty movement history does not load related tables", async () => {
  const result = await readMovementHistory({
    stockMovement: { count: async () => 0, findMany: async () => [] },
  }, "item", 1);
  assert.equal(result.total, 0);
  assert.deepEqual(result.rows, []);
});
