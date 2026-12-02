import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { episodeTransition, syncLowStockEpisode } from "../lib/alerts/episodes.ts";
import { readGlobalStocks } from "../lib/alerts/global-stock.ts";
import { readAlertCount, readAlertPage } from "../lib/alerts/read-alerts.ts";
import { dismissAlert, AlertError } from "../lib/alerts/dismiss-alert.ts";
import { submitDismissal } from "../lib/alerts/submit-dismissal.ts";
import { dismissAlertSchema } from "../lib/validations/alerts.ts";

const manager = { id: randomUUID(), role: "MANAGER", isActive: true };
const episodeId = randomUUID();
const itemId = randomUUID();
const decimal = (value) => ({ toFixed: () => value, toString: () => value });
function form(extra = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ episodeId, ...extra })) data.set(key, value);
  return data;
}

test("low-stock transitions keep a dismissed/open episode until genuine recovery", () => {
  assert.equal(episodeTransition(true, false), "open");
  assert.equal(episodeTransition(true, true), "keep");
  assert.equal(episodeTransition(false, true), "resolve");
  assert.equal(episodeTransition(false, false), "keep");
});

test("global quantities combine exact signed effects and exclude transfers in SQL", async () => {
  let calls = 0;
  const tx = { stockMovement: { groupBy: async (query) => {
    calls++;
    assert.deepEqual(query.where, { itemId: { in: [itemId] }, kind: { not: "TRANSFER" } });
    return [
      { itemId, kind: "RECEIPT", _sum: { quantity: decimal("1000000000000000.001") } },
      { itemId, kind: "ISSUE", _sum: { quantity: decimal("0.125") } },
      { itemId, kind: "ADJUSTMENT", _sum: { quantity: decimal("-0.001") } },
    ];
  } } };
  assert.equal((await readGlobalStocks(tx, [itemId])).get(itemId), BigInt("999999999999999875"));
  assert.equal((await readGlobalStocks(tx, [])).size, 0);
  assert.equal(calls, 1);
});

test("episode sync includes equality/zero, preserves dismissal, resolves archives and stores no quantity", async () => {
  for (const fixture of [
    { archivedAt: null, stock: "0", reorder: "0", open: null, expected: "create" },
    { archivedAt: null, stock: "10.125", reorder: "10.125", open: null, expected: "create" },
    { archivedAt: null, stock: "9", reorder: "10", open: { id: episodeId }, expected: null },
    { archivedAt: null, stock: "10.126", reorder: "10.125", open: { id: episodeId }, expected: "update" },
    { archivedAt: new Date(), stock: "0", reorder: "10", open: { id: episodeId }, expected: "update" },
  ]) {
    const writes = [];
    await syncLowStockEpisode({
      item: { findUniqueOrThrow: async () => ({ archivedAt: fixture.archivedAt, reorderLevel: decimal(fixture.reorder) }) },
      stockMovement: { groupBy: async () => [{ itemId, kind: "RECEIPT", _sum: { quantity: decimal(fixture.stock) } }] },
      lowStockEpisode: {
        findFirst: async () => fixture.open,
        create: async (args) => { writes.push(["create", args]); },
        update: async (args) => { writes.push(["update", args]); },
      },
    }, itemId);
    assert.equal(writes.length, fixture.expected ? 1 : 0);
    if (fixture.expected) assert.equal(writes[0][0], fixture.expected);
    if (fixture.expected === "create") assert.deepEqual(Object.keys(writes[0][1].data).sort(), ["itemId", "startedAt"]);
    if (fixture.expected === "update") assert.deepEqual(Object.keys(writes[0][1].data), ["resolvedAt"]);
  }
});

test("dismissal schema rejects malformed identity and privilege fields", () => {
  assert.deepEqual(dismissAlertSchema.parse({ episodeId }), { episodeId });
  assert.equal(dismissAlertSchema.safeParse({ episodeId: "bad" }).success, false);
  assert.equal(dismissAlertSchema.safeParse({ episodeId, dismissedById: manager.id }).success, false);
});

test("dismissal denies anonymous, inactive and staff actors without calling the writer", async () => {
  for (const actor of [null, { ...manager, isActive: false }, { ...manager, role: "STAFF" }]) {
    const result = await submitDismissal(form(), {
      getActor: async () => actor, dismiss: async () => assert.fail("Unauthorized dismissal"),
    });
    assert.ok(result.error);
    assert.equal(result.success, undefined);
  }
});

test("dismissal derives manager identity and confirms shared/repeated dismissals", async () => {
  for (const changed of [true, false]) {
    const result = await submitDismissal(form({ actorId: "forged", itemId: "forged" }), {
      getActor: async () => manager,
      dismiss: async (actorId, input) => {
        assert.equal(actorId, manager.id);
        assert.deepEqual(input, { episodeId });
        return { changed };
      },
    });
    assert.equal(result.success, true);
    assert.match(result.message, changed ? /everyone/ : /already dismissed/);
  }
});

test("invalid/stale dismissal feedback is safe and does not report success", async () => {
  const invalid = await submitDismissal(form({ episodeId: "bad" }), {
    getActor: async () => manager, dismiss: async () => assert.fail("Invalid UUID"),
  });
  assert.ok(invalid.errors.episodeId);
  for (const code of ["FORBIDDEN", "STALE"]) {
    const state = await submitDismissal(form(), {
      getActor: async () => manager, dismiss: async () => { throw new AlertError(code); },
    });
    assert.ok(state.error);
    assert.equal(state.success, undefined);
  }
  await assert.rejects(() => dismissAlert({ $transaction: () => assert.fail("Invalid identity touched DB") },
    manager.id, { episodeId: "bad" }));
});

test("dismissal failures never leak raw session/database details", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  for (const sessionFails of [true, false]) {
    const result = await submitDismissal(form(), {
      getActor: async () => { if (sessionFails) throw new Error("private-secret"); return manager; },
      dismiss: async () => { throw new Error("private-secret"); },
    });
    assert.equal(result.error, "Unable to dismiss the alert. Please try again.");
    assert.ok(!JSON.stringify(result).includes("private-secret"));
  }
  assert.ok(!JSON.stringify(log.mock.calls.map((call) => call.arguments)).includes("private-secret"));
});

test("alert count/page are read-only, consistently filtered and bounded", async () => {
  const calls = [];
  const where = { resolvedAt: null, dismissedAt: null, item: { archivedAt: null } };
  const tx = {
    lowStockEpisode: {
      count: async (args) => { calls.push(["count", args]); return 21; },
      findMany: async (args) => { calls.push(["page", args]); return [{
        id: episodeId, itemId, startedAt: new Date(), item: {
          id: itemId, name: "Cable", sku: "CAB", unitOfMeasure: "pieces", reorderLevel: decimal("10.125"), category: { name: "Cables" },
        },
      }]; },
    },
    stockMovement: { groupBy: async () => [{ itemId, kind: "RECEIPT", _sum: { quantity: decimal("9.125") } }] },
  };
  assert.equal(await readAlertCount(tx), 21);
  const result = await readAlertPage(tx, 999);
  assert.equal(result.page, 2);
  assert.equal(result.totalPages, 2);
  assert.equal(result.rows[0].onHand, "9.125");
  assert.equal(result.rows[0].item.reorderLevel, "10.125");
  assert.deepEqual(calls[0], ["count", { where }]);
  assert.deepEqual(calls[2][1].where, where);
  assert.equal(calls[2][1].skip, 20);
  assert.equal(calls[2][1].take, 20);
});
