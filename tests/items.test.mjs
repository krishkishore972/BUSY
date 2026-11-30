import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalDecimal, itemSchema } from "../lib/validations/items.ts";
import { submitItem } from "../lib/items/submit-item.ts";
import { ItemError } from "../lib/items/errors.ts";

const actor = { id: "019afbe2-0000-7000-8000-000000000001", role: "MANAGER", isActive: true };
const id = "019afbe2-0000-7000-8000-000000000002";
const values = { sku: " CABLE ", name: " Cable ", description: "", unitOfMeasure: " pieces ", reorderLevel: "10.125", categoryId: id };
function form(extra = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ ...values, itemId: id, ...extra })) data.set(key, value);
  return data;
}

test("item validation trims strings, allows empty description, rejects invalid categories and blanks", () => {
  const parsed = itemSchema.parse(values);
  assert.equal(parsed.sku, "CABLE");
  assert.equal(parsed.description, "");
  for (const extra of [{ sku: " " }, { name: "" }, { unitOfMeasure: "" }, { categoryId: "bad" },
    { name: "x".repeat(201) }, { description: "x".repeat(2001) }, { createdById: actor.id }]) {
    assert.equal(itemSchema.safeParse({ ...values, ...extra }).success, false);
  }
});

test("reorder validation is exact, bounded and never silently rounds", () => {
  for (const value of ["0", "0.001", "999999999999999.999", "0001.200"]) {
    assert.equal(itemSchema.safeParse({ ...values, reorderLevel: value }).success, true);
  }
  for (const value of ["-1", "+1", "1e3", "NaN", "Infinity", "1.0001", "", ".1", "1000000000000000", "1,000"]) {
    assert.equal(itemSchema.safeParse({ ...values, reorderLevel: value }).success, false);
  }
  assert.equal(canonicalDecimal("0001.200"), "1.2");
  assert.equal(canonicalDecimal("000.000"), "0");
  assert.equal(canonicalDecimal("999999999999999.999"), "999999999999999.999");
});

test("all item actions deny anonymous, inactive, and staff before mutation", async () => {
  for (const operation of ["create", "edit", "archive", "restore"]) {
    for (const user of [null, { ...actor, role: "STAFF" }, { ...actor, isActive: false }]) {
      const state = await submitItem(operation, form(), {
        getActor: async () => user, change: async () => assert.fail("Unauthorized write"),
      });
      assert.ok(state.error);
      assert.equal(state.savedId, null);
    }
  }
});

test("create/edit ignore forged actors and send only validated fields", async () => {
  for (const operation of ["create", "edit"]) {
    const state = await submitItem(operation, form({ actorId: "attacker", createdById: "attacker", archivedAt: "forged" }), {
      getActor: async () => actor,
      change: async (actorId, command) => {
        assert.equal(actorId, actor.id);
        assert.deepEqual(command.input, itemSchema.parse(values));
        assert.equal(command.itemId, operation === "create" ? undefined : id);
        return { id, changed: true };
      },
    });
    assert.equal(state.savedId, id);
    assert.ok(state.message);
  }
});

test("item field validation preserves rejected input and does not call mutation", async () => {
  const state = await submitItem("create", form({ sku: " ", reorderLevel: "1.1234" }), {
    getActor: async () => actor, change: async () => assert.fail("Invalid write"),
  });
  assert.equal(state.values.sku, " ");
  assert.ok(state.errors.sku);
  assert.ok(state.errors.reorderLevel);
});

test("edit/lifecycle reject invalid item IDs and lifecycle ignores editable fields", async () => {
  for (const operation of ["edit", "archive", "restore"]) {
    const bad = await submitItem(operation, form({ itemId: "bad" }), {
      getActor: async () => actor, change: async () => assert.fail("Invalid ID"),
    });
    assert.ok(bad.errors.itemId);
  }
  for (const operation of ["archive", "restore"]) {
    const state = await submitItem(operation, form({ sku: "" }), {
      getActor: async () => actor,
      change: async (_actorId, command) => {
        assert.deepEqual(command, { operation, itemId: id });
        return { id, changed: false };
      },
    });
    assert.equal(state.message, "No changes needed.");
  }
});

test("item domain failures become safe field/general feedback", async () => {
  for (const code of ["DUPLICATE", "CATEGORY", "NOT_FOUND", "FORBIDDEN"]) {
    const state = await submitItem("edit", form(), {
      getActor: async () => actor, change: async () => { throw new ItemError(code); },
    });
    if (code === "DUPLICATE") assert.match(state.errors.sku[0], /SKU already exists/);
    else if (code === "CATEGORY") assert.ok(state.errors.categoryId);
    else assert.ok(state.error);
    assert.equal(state.savedId, null);
  }
});

test("an unselected category returns a category field error without saving", async () => {
  for (const operation of ["create", "edit"]) {
    const state = await submitItem(operation, form({ categoryId: "" }), {
      getActor: async () => actor, change: async () => assert.fail("Missing category must not save"),
    });
    assert.deepEqual(state.errors.categoryId, ["Choose a valid category."]);
    assert.equal(state.error, null);
    assert.equal(state.values.categoryId, "");
    assert.equal(state.savedId, null);
  }
});

test("item session/database failures log only safe classifications and do not leak internals", async (t) => {
  const logger = t.mock.method(console, "error", () => {});
  for (const sessionFails of [true, false]) {
    const state = await submitItem("create", form(), {
      getActor: async () => { if (sessionFails) throw new Error("private-url"); return actor; },
      change: async () => { throw Object.assign(new Error("private-url"), { code: "P2021" }); },
    });
    assert.equal(state.error, "Unable to save the item. Please try again.");
    assert.ok(!JSON.stringify(state).includes("private-url"));
  }
  assert.deepEqual(logger.mock.calls.map((call) => call.arguments), [
    ["[items] Unexpected submission failure", { operation: "create", stage: "session", kind: "Error", code: undefined }],
    ["[items] Unexpected submission failure", { operation: "create", stage: "mutation", kind: "Error", code: "P2021" }],
  ]);
  assert.ok(!JSON.stringify(logger.mock.calls.map((call) => call.arguments)).includes("private-url"));
});
