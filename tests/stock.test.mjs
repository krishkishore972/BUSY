import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { movementSchema, normalizedQuantity, quantityUnits, unitsToQuantity } from "../lib/validations/stock.ts";
import { submitMovement } from "../lib/stock/submit-movement.ts";
import { StockError } from "../lib/stock/errors.ts";
import { recordMovement } from "../lib/stock/record-movement.ts";
import { readStockBalances } from "../lib/stock/balances.ts";

const actor = { id: randomUUID(), role: "MANAGER", isActive: true };
const itemId = randomUUID();
const locationId = randomUUID();
const destinationLocationId = randomUUID();
const base = { requestId: randomUUID(), itemId, kind: "RECEIPT", quantity: "10.125",
  locationId, sourceLocationId: null, destinationLocationId: null, reason: null };
function form(extra = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ ...base, ...extra })) if (value !== null) data.set(key, value);
  return data;
}

test("movement quantities are exact, normalized, bounded and nonzero", () => {
  assert.equal(normalizedQuantity("00010.100"), "10.1");
  assert.equal(normalizedQuantity("-000.000"), "0");
  assert.equal(unitsToQuantity(quantityUnits("0.1") + quantityUnits("0.2")), "0.3");
  // Aggregates can exceed one movement's precision without losing fractions.
  const sum = quantityUnits("999999999999999.999") * BigInt(10000);
  assert.equal(unitsToQuantity(sum + BigInt(1)), "9999999999999999990.001");
  for (const quantity of ["0", "-0.000", "-1", "1.0001", "1e2", "+1", "NaN", "Infinity", ".5", "1000000000000000"]) {
    assert.equal(movementSchema.safeParse({ ...base, quantity }).success, false, quantity);
  }
  assert.equal(movementSchema.parse({ ...base, quantity: " 001.200 " }).quantity, "1.2");
  assert.equal(movementSchema.parse({ ...base, quantity: "999999999999999.999" }).quantity, "999999999999999.999");
});

test("movement kind controls sign, required reason, location shape and distinct endpoints", () => {
  assert.equal(movementSchema.safeParse({ ...base, kind: "ISSUE" }).success, true);
  assert.equal(movementSchema.safeParse({ ...base, kind: "ADJUSTMENT", quantity: "-2.125", reason: " Damaged " }).success, true);
  assert.equal(movementSchema.safeParse({ ...base, kind: "TRANSFER", locationId: null,
    sourceLocationId: locationId, destinationLocationId }).success, true);
  for (const extra of [
    { kind: "ADJUSTMENT" }, { kind: "ADJUSTMENT", reason: " \n " }, { kind: "ADJUSTMENT", quantity: "0", reason: "Count" },
    { kind: "TRANSFER" }, { kind: "TRANSFER", locationId: null, sourceLocationId: locationId, destinationLocationId: locationId },
    { sourceLocationId: locationId }, { reason: "Unexpected" }, { locationId: null }, { itemId: "bad" },
    { requestId: "bad" }, { kind: "DELETE" }, { recordedById: actor.id },
  ]) assert.equal(movementSchema.safeParse({ ...base, ...extra }).success, false);
});

test("anonymous and inactive movement submissions cannot reach the writer", async () => {
  for (const user of [null, { ...actor, isActive: false }]) {
    const result = await submitMovement(form(), {
      getActor: async () => user, record: async () => assert.fail("Unauthorized write"), nextRequestId: randomUUID,
    });
    assert.match(result.error, /active account/);
    assert.equal(result.values.requestId, base.requestId);
  }
});

test("invalid movement input retains request ID and reports field errors", async () => {
  const state = await submitMovement(form({ quantity: "0", locationId: "" }), {
    getActor: async () => actor, record: async () => assert.fail("Invalid write"), nextRequestId: randomUUID,
  });
  assert.ok(state.errors.quantity);
  assert.ok(state.errors.locationId);
  assert.equal(state.values.requestId, base.requestId);
  assert.equal(state.error, null);
});

test("movement actor comes from session; success rotates key and clears amount", async () => {
  const nextId = randomUUID();
  const result = await submitMovement(form({ recordedById: "forged", role: "MANAGER", quantity: "001.200" }), {
    getActor: async () => actor,
    record: async (actorId, input) => {
      assert.equal(actorId, actor.id);
      assert.deepEqual(input, { ...base, quantity: "1.2" });
      return { id: randomUUID(), itemId, replayed: false };
    },
    nextRequestId: () => nextId,
  });
  assert.equal(result.values.requestId, nextId);
  assert.equal(result.values.quantity, "");
  assert.equal(result.savedItemId, itemId);
  assert.equal(result.message, "Movement recorded.");
});

test("a replay is explicit and domain failures never rotate the request key", async () => {
  const replay = await submitMovement(form(), {
    getActor: async () => actor, record: async () => ({ id: randomUUID(), itemId, replayed: true }), nextRequestId: randomUUID,
  });
  assert.match(replay.message, /already recorded/);
  for (const code of ["AUTH", "FORBIDDEN", "ITEM", "ARCHIVED", "LOCATION", "INSUFFICIENT", "CONFLICT"]) {
    const result = await submitMovement(form(), {
      getActor: async () => actor, record: async () => { throw new StockError(code); }, nextRequestId: randomUUID,
    });
    assert.ok(result.error);
    assert.equal(result.values.requestId, base.requestId);
    assert.equal(result.values.quantity, "10.125");
    assert.equal(result.savedItemId, undefined);
  }
});

test("unknown movement failures preserve retry key and sanitize diagnostics", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const result = await submitMovement(form(), {
    getActor: async () => actor,
    record: async () => { throw Object.assign(new Error("private-connection-secret"), { code: "P2021" }); },
    nextRequestId: randomUUID,
  });
  assert.match(result.error, /same form/);
  assert.equal(result.values.requestId, base.requestId);
  assert.deepEqual(log.mock.calls[0].arguments, ["[stock] Unexpected movement failure", { stage: "record", code: "P2021" }]);
  assert.ok(!JSON.stringify(result).includes("private-connection-secret"));
});

test("movement retries are bounded and limited to known rolled-back conflicts", async () => {
  for (const code of ["P2034", "P2002"]) {
    let calls = 0;
    const db = { $transaction: async () => {
      calls++;
      if (calls < 3) throw Object.assign(new Error("retryable"), { code });
      return { id: "saved", itemId, replayed: false };
    } };
    assert.equal((await recordMovement(db, actor.id, base)).id, "saved");
    assert.equal(calls, 3);
    calls = 0;
    db.$transaction = async () => { calls++; throw Object.assign(new Error("exhausted"), { code }); };
    await assert.rejects(() => recordMovement(db, actor.id, base), /exhausted/);
    assert.equal(calls, 3);
  }
  let calls = 0;
  await assert.rejects(() => recordMovement({ $transaction: async () => {
    calls++; throw new Error("Uncertain network outcome");
  } }, actor.id, base), /Uncertain network/);
  assert.equal(calls, 1);
});

test("balance queries never overlap on the transaction connection and preserve exact signed effects", async () => {
  let executing = false;
  const calls = [];
  const decimal = (value) => ({ toFixed: (places) => {
    assert.equal(places, 3);
    return value;
  } });
  const results = [
    [
      { locationId, kind: "RECEIPT", _sum: { quantity: decimal("10.125") } },
      { locationId, kind: "ISSUE", _sum: { quantity: decimal("0.125") } },
      { locationId, kind: "ADJUSTMENT", _sum: { quantity: decimal("-1.000") } },
    ],
    [{ sourceLocationId: locationId, _sum: { quantity: decimal("3.125") } }],
    [{ destinationLocationId, _sum: { quantity: decimal("3.125") } }],
  ];
  const balances = await readStockBalances({ stockMovement: {
    groupBy: async (query) => {
      assert.equal(executing, false, "A second query started while this transaction connection was busy");
      executing = true;
      const index = calls.length;
      calls.push(query);
      await new Promise((resolve) => setImmediate(resolve));
      executing = false;
      return results[index];
    },
  } }, itemId);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls.map((query) => query.by),
    [["locationId", "kind"], ["sourceLocationId"], ["destinationLocationId"]]);
  assert.ok(calls.every((query) => query.where.itemId === itemId));
  assert.equal(unitsToQuantity(balances.get(locationId)), "5.875");
  assert.equal(unitsToQuantity(balances.get(destinationLocationId)), "3.125");
});
