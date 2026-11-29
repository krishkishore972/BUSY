import assert from "node:assert/strict";
import { test } from "node:test";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { createStaffHandler } from "../lib/accounts/create-staff-handler.ts";
import { createProvisioningOptions } from "../lib/accounts/provisioning-options.ts";
import {
  provisionAccount, AccountExistsError, ManagerExistsError,
} from "../lib/accounts/provision-account.ts";
import { bootstrapManagerSchema } from "../lib/validations/accounts.ts";

const origin = "http://localhost:3000";
const input = { name: " Test Staff ", email: " STAFF@EXAMPLE.TEST ", password: "Test-password-123!" };

function request(body = input, headers = {}) {
  return new Request(`${origin}/api/staff`, {
    method: "POST",
    headers: { origin, "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function handler(actor, createStaff = async (value) => ({
  id: "test-id", ...value, role: "STAFF", isActive: true,
})) {
  return createStaffHandler({ getActor: async () => actor, createStaff });
}

test("staff creation rejects anonymous, inactive manager, and active staff", async () => {
  for (const [actor, status] of [
    [null, 401],
    [{ role: "MANAGER", isActive: false }, 401],
    [{ role: "STAFF", isActive: true }, 403],
  ]) {
    const post = handler(actor, async () => assert.fail("Must not create an account"));
    assert.equal((await post(request())).status, status);
  }
});

test("staff creation requires same-origin JSON requests", async () => {
  const post = handler({ role: "MANAGER", isActive: true }, async () => assert.fail());
  assert.equal((await post(request(input, { origin: "https://other.example" }))).status, 403);
  assert.equal((await post(request(input, { origin: "" }))).status, 403);
  assert.equal((await post(request(input, { "content-type": "text/plain" }))).status, 415);
});

test("manager creates normalized STAFF without returning password, tokens, or cookies", async () => {
  const post = handler({ role: "MANAGER", isActive: true }, async (value) => {
    assert.deepEqual(value, {
      name: "Test Staff", email: "staff@example.test", password: input.password,
    });
    return {
      id: "test-id", ...value, role: "STAFF", isActive: true,
      passwordHash: "sensitive", token: "sensitive",
    };
  });
  const response = await post(request());
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    user: { id: "test-id", name: "Test Staff", email: "staff@example.test", role: "STAFF", isActive: true },
  });
});

test("manager cannot supply role, status, or bypass input validation", async () => {
  const post = handler({ role: "MANAGER", isActive: true }, async () => assert.fail());
  for (const body of [
    { ...input, role: "MANAGER" }, { ...input, isActive: false },
    { ...input, emailVerified: true }, { ...input, name: " " },
    { ...input, email: "invalid" }, { ...input, password: "short" },
    { ...input, password: "a".repeat(129) },
  ]) {
    assert.equal((await post(request(body))).status, 400);
  }
  const malformed = new Request(`${origin}/api/staff`, {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: "{",
  });
  assert.equal((await post(malformed)).status, 400);
});

test("duplicate and internal failures return safe errors", async () => {
  for (const [error, status] of [
    [new AccountExistsError(), 409], [new Error("secret database URL"), 500],
  ]) {
    const post = handler({ role: "MANAGER", isActive: true }, async () => { throw error; });
    const response = await post(request());
    assert.equal(response.status, status);
    assert.ok(!(await response.text()).includes("secret database URL"));
  }
});

test("internal Better Auth provisioner hashes passwords and does not create a session", async () => {
  for (const role of ["STAFF", "MANAGER"]) {
    const store = { user: [], account: [], session: [], verification: [] };
    const auth = betterAuth({
      ...createProvisioningOptions(role),
      database: memoryAdapter(store),
      baseURL: origin,
      secret: "test-only-secret-not-for-production-1234567890",
      logger: { disabled: true },
    });
    const result = await auth.api.signUpEmail({
      body: {
        name: "Test", email: `${role.toLowerCase()}@example.test`,
        password: input.password, role: role === "STAFF" ? "MANAGER" : "STAFF",
        isActive: false,
      },
    });
    assert.equal(result.user.role, role);
    assert.equal(result.user.isActive, true);
    assert.equal(result.token, null);
    assert.equal(store.session.length, 0);
    assert.equal(store.account.length, 1);
    assert.ok(store.account[0].password);
    assert.notEqual(store.account[0].password, input.password);
  }
});

test("bootstrap refuses existing manager without modifying records", async () => {
  let queries = 0;
  const tx = {
    $executeRaw: async () => {},
    user: { findFirst: async () => { queries++; return { id: "existing-manager" }; } },
  };
  const fake = { $transaction: async (work) => work(tx) };
  await assert.rejects(provisionAccount(fake, input, "MANAGER"), ManagerExistsError);
  assert.equal(queries, 1);
});

test("bootstrap refuses to promote or overwrite an existing staff email", async () => {
  const tx = {
    $executeRaw: async () => {},
    user: { findFirst: async (query) =>
      query.where.role ? null : { id: "existing-staff" } },
  };
  const fake = { $transaction: async (work) => work(tx) };
  await assert.rejects(provisionAccount(fake, input, "MANAGER"), AccountExistsError);
});

test("bootstrap rejects missing environment values", () => {
  assert.equal(bootstrapManagerSchema.safeParse({}).success, false);
});
