import assert from "node:assert/strict";
import { test } from "node:test";
import { assignmentSchema } from "../lib/validations/assignments.ts";
import { submitAssignment } from "../lib/assignments/submit-assignment.ts";
import { AssignmentError } from "../lib/assignments/errors.ts";

const manager = { id: "019afbe2-0000-7000-8000-000000000001", role: "MANAGER", isActive: true };
const userId = "019afbe2-0000-7000-8000-000000000002";
const locationId = "019afbe2-0000-7000-8000-000000000003";
function form(values = {}) {
  const result = new FormData();
  for (const [key, value] of Object.entries({ userId, locationId, ...values })) result.set(key, value);
  return result;
}

test("assignment schema requires UUID selections and rejects privileged fields", () => {
  assert.deepEqual(assignmentSchema.parse({ userId, locationId }), { userId, locationId });
  for (const value of [
    {}, { userId: "", locationId }, { userId, locationId: "invalid" },
    { userId, locationId, assignedById: manager.id },
  ]) assert.equal(assignmentSchema.safeParse(value).success, false);
});

test("assign and unassign both reject anonymous, inactive, and staff actors", async () => {
  for (const operation of ["assign", "unassign"]) {
    for (const actor of [null, { ...manager, role: "STAFF" }, { ...manager, isActive: false }]) {
      const state = await submitAssignment(operation, form(), {
        getActor: async () => actor,
        change: async () => assert.fail("Unauthorized change"),
      });
      assert.equal(state.success, false);
      assert.ok(state.error);
    }
  }
});

test("invalid assignment selections report field errors without changing records", async () => {
  const state = await submitAssignment("assign", form({ userId: "", locationId: "" }), {
    getActor: async () => manager,
    change: async () => assert.fail("Invalid write"),
  });
  assert.ok(state.errors.userId.length);
  assert.ok(state.errors.locationId.length);
  assert.equal(state.success, false);
});

test("assign derives actor and operation from trusted arguments, not spoofed FormData", async () => {
  const state = await submitAssignment("assign", form({ assignedById: userId, operation: "unassign" }), {
    getActor: async () => manager,
    change: async (actor, input, operation) => {
      assert.equal(actor, manager.id);
      assert.deepEqual(input, { userId, locationId });
      assert.equal(operation, "assign");
      return { changed: true, token: "private" };
    },
  });
  assert.equal(state.success, true);
  assert.deepEqual(state.values, { userId: "", locationId: "" });
  assert.equal(state.message, "Staff member assigned to location.");
  assert.ok(!JSON.stringify(state).includes("private"));
});

test("unassign confirms retention and safely handles repeated removal", async () => {
  for (const changed of [true, false]) {
    const state = await submitAssignment("unassign", form(), {
      getActor: async () => manager,
      change: async (_actor, input, operation) => {
        assert.equal(operation, "unassign");
        assert.deepEqual(input, { userId, locationId });
        return { changed };
      },
    });
    assert.equal(state.success, true);
    assert.equal(state.message, changed
      ? "Assignment removed. The user and location were kept."
      : "This assignment was already removed.");
  }
});

test("duplicate assignments return a helpful location error and retain selections", async () => {
  const state = await submitAssignment("assign", form(), {
    getActor: async () => manager,
    change: async () => { throw new AssignmentError("ALREADY_ASSIGNED", "locationId"); },
  });
  assert.equal(state.success, false);
  assert.match(state.errors.locationId[0], /already assigned/);
  assert.deepEqual(state.values, { userId, locationId });
});

test("invalid staff roles and stale missing selections return useful field errors", async () => {
  for (const [code, field] of [
    ["INVALID_STAFF_ROLE", "userId"], ["STAFF_NOT_FOUND", "userId"], ["LOCATION_NOT_FOUND", "locationId"],
  ]) {
    const state = await submitAssignment("assign", form(), {
      getActor: async () => manager,
      change: async () => { throw new AssignmentError(code, field); },
    });
    assert.ok(state.errors[field].length);
    assert.equal(state.success, false);
  }
});

test("transactional permission rejection is not swallowed as success", async () => {
  const state = await submitAssignment("unassign", form(), {
    getActor: async () => manager,
    change: async () => { throw new AssignmentError("FORBIDDEN"); },
  });
  assert.equal(state.success, false);
  assert.match(state.error, /active manager/);
});

test("assignment errors never leak raw database failures", async () => {
  for (const lookupFails of [false, true]) {
    const state = await submitAssignment("assign", form(), {
      getActor: async () => { if (lookupFails) throw new Error("private-db-url"); return manager; },
      change: async () => { throw new Error("private-db-url"); },
    });
    assert.equal(state.error, "Unable to change the assignment. Please try again.");
    assert.ok(!JSON.stringify(state).includes("private-db-url"));
  }
});
