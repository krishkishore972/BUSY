import assert from "node:assert/strict";
import { test } from "node:test";
import { categorySchema, editCategorySchema } from "../lib/validations/categories.ts";
import { submitCategory } from "../lib/categories/submit-category.ts";
import { CategoryError } from "../lib/categories/errors.ts";

const manager = { id: "019afbe2-0000-7000-8000-000000000001", role: "MANAGER", isActive: true };
const categoryId = "019afbe2-0000-7000-8000-000000000002";
function form(values = {}) {
  const result = new FormData();
  for (const [key, value] of Object.entries({ name: " Electronics ", ...values })) result.set(key, value);
  return result;
}

test("category schema trims names, preserves display case, and validates edit IDs", () => {
  assert.deepEqual(categorySchema.parse({ name: " Electronics " }), { name: "Electronics" });
  assert.deepEqual(editCategorySchema.parse({ name: " Electronics ", categoryId }), { name: "Electronics", categoryId });
  for (const input of [{ name: "" }, { name: "\n\t " }, { name: 1 }, { name: "x".repeat(101) },
    { name: "Electronics", createdById: manager.id }]) {
    assert.equal(categorySchema.safeParse(input).success, false);
  }
  assert.equal(editCategorySchema.safeParse({ name: "Electronics", categoryId: "invalid" }).success, false);
});

test("category create/edit both deny anonymous, inactive, and staff callers", async () => {
  for (const operation of ["create", "edit"]) {
    for (const actor of [null, { ...manager, role: "STAFF" }, { ...manager, isActive: false }]) {
      const state = await submitCategory(operation, form({ categoryId }), {
        getActor: async () => actor,
        change: async () => assert.fail("Unauthorized write"),
      });
      assert.ok(state.error);
      assert.equal(state.success, false);
    }
  }
});

test("invalid category form reports field errors and does not mutate", async () => {
  const state = await submitCategory("edit", form({ name: " ", categoryId: "bad" }), {
    getActor: async () => manager,
    change: async () => assert.fail("Invalid write"),
  });
  assert.ok(state.errors.name.length);
  assert.ok(state.errors.categoryId.length);
  assert.equal(state.values.name, " ");
});

test("category create ignores forged creator/role/edit fields, clears values, and returns safe confirmation", async () => {
  const state = await submitCategory("create", form({ createdById: "attacker", role: "MANAGER", categoryId }), {
    getActor: async () => manager,
    change: async (actor, input, editId) => {
      assert.equal(actor, manager.id);
      assert.deepEqual(input, { name: "Electronics" });
      assert.equal(editId, undefined);
      return { id: categoryId, name: input.name, secret: "private" };
    },
  });
  assert.equal(state.success, true);
  assert.equal(state.values.name, "");
  assert.equal(state.message, "Created category: Electronics.");
  assert.ok(!JSON.stringify(state).includes("private"));
});

test("category edit passes only validated identity/name and retains the saved name", async () => {
  const state = await submitCategory("edit", form({ categoryId, createdById: "attacker" }), {
    getActor: async () => manager,
    change: async (actor, input, editId) => {
      assert.equal(actor, manager.id);
      assert.equal(editId, categoryId);
      assert.deepEqual(input, { name: "Electronics" });
      return { id: editId, name: input.name };
    },
  });
  assert.equal(state.success, true);
  assert.equal(state.values.name, "Electronics");
  assert.equal(state.message, "Updated category: Electronics.");
});

test("case-insensitive duplicate category failures become a name-field error for create and edit", async () => {
  for (const operation of ["create", "edit"]) {
    const state = await submitCategory(operation, form({ categoryId }), {
      getActor: async () => manager,
      change: async () => { throw new CategoryError("DUPLICATE"); },
    });
    assert.match(state.errors.name[0], /already exists.*ignoring letter case/);
    assert.equal(state.success, false);
    assert.equal(state.values.name, " Electronics ");
  }
});

test("missing category and transactional permission rejection are safe failures", async () => {
  for (const code of ["NOT_FOUND", "FORBIDDEN"]) {
    const state = await submitCategory("edit", form({ categoryId }), {
      getActor: async () => manager,
      change: async () => { throw new CategoryError(code); },
    });
    assert.ok(state.error);
    assert.equal(state.success, false);
  }
});

test("category session/database failures do not leak raw details", async () => {
  for (const lookupFails of [true, false]) {
    const state = await submitCategory("create", form(), {
      getActor: async () => { if (lookupFails) throw new Error("private-db-url"); return manager; },
      change: async () => { throw new Error("private-db-url"); },
    });
    assert.equal(state.error, "Unable to save the category. Please try again.");
    assert.ok(!JSON.stringify(state).includes("private-db-url"));
  }
});
