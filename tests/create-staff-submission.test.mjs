import assert from "node:assert/strict";
import { test } from "node:test";
import { submitCreateStaff } from "../lib/accounts/create-staff-submission.ts";
import { AccountExistsError } from "../lib/accounts/provision-account.ts";

function form(values = {}) {
  const result = new FormData();
  for (const [key, value] of Object.entries({
    name: " Test Staff ", email: " STAFF@EXAMPLE.TEST ", password: " private-password-123 ",
    ...values,
  })) result.set(key, value);
  return result;
}
const manager = { role: "MANAGER", isActive: true };

test("staff form rechecks anonymous, staff, and inactive-manager permissions on submission", async () => {
  for (const actor of [null, { role: "STAFF", isActive: true }, { role: "MANAGER", isActive: false }]) {
    const state = await submitCreateStaff(form(), {
      getActor: async () => actor,
      createStaff: async () => assert.fail("Unauthorized submission cannot create staff"),
    });
    assert.ok(state.error);
    assert.equal(state.createdStaff, null);
    assert.equal("password" in state.values, false);
  }
});

test("invalid staff form reports field errors without provisioning", async () => {
  const state = await submitCreateStaff(form({ name: " ", email: "invalid", password: "short" }), {
    getActor: async () => manager,
    createStaff: async () => assert.fail("Invalid submission cannot create staff"),
  });
  for (const key of ["name", "email", "password"]) assert.ok(state.errors[key].length);
  assert.equal(state.createdStaff, null);
});

test("successful staff form normalizes input, clears fields, and returns only safe confirmation", async () => {
  const state = await submitCreateStaff(form(), {
    getActor: async () => manager,
    createStaff: async (input) => {
      assert.deepEqual(input, {
        name: "Test Staff", email: "staff@example.test", password: " private-password-123 ",
      });
      return { ...input, role: "STAFF", token: "private-token" };
    },
  });
  assert.deepEqual(state, {
    values: { name: "", email: "" }, errors: null, error: null,
    createdStaff: { name: "Test Staff", email: "staff@example.test" },
  });
});

test("duplicate staff email becomes a field error and preserves only non-sensitive input", async () => {
  const state = await submitCreateStaff(form(), {
    getActor: async () => manager,
    createStaff: async () => { throw new AccountExistsError(); },
  });
  assert.ok(state.errors.email[0].includes("already uses"));
  assert.deepEqual(state.values, { name: " Test Staff ", email: " STAFF@EXAMPLE.TEST " });
  assert.ok(!JSON.stringify(state).includes("private-password"));
});

test("unexpected creation and session errors are safe and retryable", async () => {
  for (const lookupFails of [false, true]) {
    const state = await submitCreateStaff(form(), {
      getActor: async () => { if (lookupFails) throw new Error("private-db-details"); return manager; },
      createStaff: async () => { throw new Error("private-db-details"); },
    });
    assert.equal(state.error, "Unable to create the account. Please try again.");
    assert.equal(state.createdStaff, null);
    assert.ok(!JSON.stringify(state).includes("private-db-details"));
  }
});
