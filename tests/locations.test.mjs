import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocationSchema } from "../lib/validations/locations.ts";
import { submitCreateLocation } from "../lib/locations/create-location-submission.ts";
import { readLocationPage } from "../lib/locations/list-locations.ts";

const manager = { id: "manager-id", role: "MANAGER", isActive: true };
function form(values = {}) {
  const result = new FormData();
  for (const [key, value] of Object.entries({
    name: " Main Warehouse ", description: " Ground floor ", ...values,
  })) result.set(key, value);
  return result;
}

test("location schema normalizes text and treats omitted/blank descriptions as null", () => {
  assert.deepEqual(createLocationSchema.parse({ name: " Warehouse ", description: " Ground floor " }),
    { name: "Warehouse", description: "Ground floor" });
  for (const description of [undefined, null, "", " \t\n "]) {
    assert.equal(createLocationSchema.parse({ name: "Warehouse", description }).description, null);
  }
});

test("location schema rejects blank names, invalid types, excessive lengths, and identity fields", () => {
  for (const value of [
    { name: " \n\t " }, { name: 123 }, { name: "x".repeat(101) },
    { name: "Warehouse", description: "x".repeat(2001) },
    { name: "Warehouse", description: 123 },
    { name: "Warehouse", createdById: "attacker" },
  ]) assert.equal(createLocationSchema.safeParse(value).success, false);
});

test("location submission rejects anonymous, inactive, and staff actors without writing", async () => {
  for (const actor of [null, { ...manager, isActive: false }, { ...manager, role: "STAFF" }]) {
    const state = await submitCreateLocation(form(), {
      getActor: async () => actor,
      createLocation: async () => assert.fail("Unauthorized write"),
    });
    assert.ok(state.error);
    assert.equal(state.createdLocation, null);
  }
});

test("location form returns field errors and retains input on invalid submission", async () => {
  const state = await submitCreateLocation(form({ name: "", description: "x".repeat(2001) }), {
    getActor: async () => manager,
    createLocation: async () => assert.fail("Invalid write"),
  });
  assert.ok(state.errors.name.length);
  assert.ok(state.errors.description.length);
  assert.equal(state.values.description.length, 2001);
});

test("location creation derives creator from session, not spoofed form identity", async () => {
  const state = await submitCreateLocation(form({ createdById: "attacker", role: "MANAGER" }), {
    getActor: async () => manager,
    createLocation: async (input) => {
      assert.deepEqual(input, {
        name: "Main Warehouse", description: "Ground floor", createdById: manager.id,
      });
      return { id: "location-id", name: input.name, secret: "private" };
    },
  });
  assert.deepEqual(state, {
    values: { name: "", description: "" }, errors: null, error: null,
    createdLocation: { id: "location-id", name: "Main Warehouse" },
  });
});

test("location creation handles optional description and does not reject duplicate names", async () => {
  let writes = 0;
  const dependencies = {
    getActor: async () => manager,
    createLocation: async (input) => {
      assert.equal(input.description, null);
      return { id: `location-${++writes}`, name: input.name };
    },
  };
  for (let i = 0; i < 2; i++) {
    const state = await submitCreateLocation(form({ description: "" }), dependencies);
    assert.ok(state.createdLocation);
  }
  assert.equal(writes, 2);
});

test("location action rechecks permissions after a manager is demoted", async () => {
  let actor = manager;
  let writes = 0;
  const dependencies = {
    getActor: async () => actor,
    createLocation: async () => { writes++; return { id: "location", name: "Warehouse" }; },
  };
  assert.ok((await submitCreateLocation(form(), dependencies)).createdLocation);
  actor = { ...manager, role: "STAFF" };
  assert.ok((await submitCreateLocation(form(), dependencies)).error);
  assert.equal(writes, 1);
});

test("location lookup/write failures return generic retryable errors without raw details", async () => {
  for (const lookupFails of [false, true]) {
    const state = await submitCreateLocation(form(), {
      getActor: async () => { if (lookupFails) throw new Error("private-db-details"); return manager; },
      createLocation: async () => { throw new Error("private-db-details"); },
    });
    assert.equal(state.error, "Unable to create the location. Please try again.");
    assert.equal(state.createdLocation, null);
    assert.equal(state.values.name, " Main Warehouse ");
    assert.ok(!JSON.stringify(state).includes("private-db-details"));
  }
});

test("empty location list has a usable first page and zero total", async () => {
  const result = await readLocationPage(undefined, {
    count: async () => 0,
    findPage: async (skip, take) => { assert.equal(skip, 0); assert.equal(take, 20); return []; },
  });
  assert.deepEqual(result, { rows: [], total: 0, page: 1, totalPages: 1 });
});

test("location list bounds reads and clamps out-of-range pages", async () => {
  const result = await readLocationPage("999", {
    count: async () => 43,
    findPage: async (skip, take) => {
      assert.equal(skip, 40);
      assert.equal(take, 20);
      return [{ id: "last-page-location" }];
    },
  });
  assert.equal(result.page, 3);
  assert.equal(result.totalPages, 3);
  assert.equal(result.total, 43);
});

test("invalid location page inputs fall back to the first page", async () => {
  for (const page of ["bad", "-1", "0", "1.5", "9999999999999999999"]) {
    const result = await readLocationPage(page, {
      count: async () => 50,
      findPage: async (skip) => { assert.equal(skip, 0); return []; },
    });
    assert.equal(result.page, 1);
  }
});

test("location list read failures propagate instead of masquerading as an empty list", async () => {
  await assert.rejects(readLocationPage(1, {
    count: async () => { throw new Error("test read failure"); },
    findPage: async () => assert.fail("Should not read after count failure"),
  }));
});
