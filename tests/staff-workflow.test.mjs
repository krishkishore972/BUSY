import assert from "node:assert/strict";
import { test } from "node:test";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { createAuthOptions } from "../app/lib/auth-options.ts";
import { createProvisioningOptions } from "../lib/accounts/provisioning-options.ts";
import { createStaffHandler } from "../lib/accounts/create-staff-handler.ts";
import { AccountExistsError } from "../lib/accounts/provision-account.ts";

test("isolated manager -> staff creation -> staff login workflow preserves manager session and permissions", async () => {
  const origin = "http://localhost:3000";
  const store = { user: [], account: [], session: [], verification: [] };
  const common = {
    baseURL: origin,
    secret: "test-only-secret-not-for-production-1234567890",
    rateLimit: { enabled: false },
    logger: { disabled: true },
  };
  const internal = (role) => betterAuth({
    ...createProvisioningOptions(role), ...common, database: memoryAdapter(store),
  });
  const password = "Test-only-initial-password-123!";
  const manager = await internal("MANAGER").api.signUpEmail({
    body: { name: "Manager", email: "manager@example.test", password },
  });
  const auth = betterAuth({
    ...createAuthOptions(async (id) => store.user.find((u) => u.id === id)?.isActive === true),
    ...common, database: memoryAdapter(store),
  });
  const authRequest = (path, body, cookie) => auth.handler(new Request(`${origin}/api/auth${path}`, {
    method: body ? "POST" : "GET",
    headers: { origin, ...(body ? { "content-type": "application/json" } : {}), ...(cookie ? { cookie } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }));
  const cookies = (response) => response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  const managerLogin = await authRequest("/sign-in/email", { email: "manager@example.test", password });
  assert.equal(managerLogin.status, 200);
  const managerCookie = cookies(managerLogin);
  const post = createStaffHandler({
    getActor: async (headers) => {
      const session = await auth.api.getSession({ headers });
      return session ? store.user.find((u) => u.id === session.user.id) : null;
    },
    createStaff: async (input) => {
      if (store.user.some((u) => u.email === input.email)) throw new AccountExistsError();
      return (await internal("STAFF").api.signUpEmail({ body: input })).user;
    },
  });
  const createRequest = (cookie) => new Request(`${origin}/api/staff`, {
    method: "POST", headers: { origin, cookie, "content-type": "application/json" },
    body: JSON.stringify({ name: "Staff", email: "staff@example.test", password }),
  });

  const created = await post(createRequest(managerCookie));
  assert.equal(created.status, 201);
  assert.equal((await created.json()).user.role, "STAFF");
  assert.equal(created.headers.get("set-cookie"), null);
  const managerSession = await authRequest("/get-session", undefined, managerCookie);
  assert.equal((await managerSession.json()).user.id, manager.user.id);
  assert.equal((await post(createRequest(managerCookie))).status, 409);

  const staffLogin = await authRequest("/sign-in/email", { email: "staff@example.test", password });
  assert.equal(staffLogin.status, 200);
  const staffCookie = cookies(staffLogin);
  assert.equal((await post(createRequest(staffCookie))).status, 403);
  const publicSignup = await authRequest("/sign-up/email", {
    name: "Public", email: "public@example.test", password,
  });
  assert.equal(publicSignup.ok, false);
  assert.equal(store.user.length, 2);

  // A previously valid manager session must not bypass a role/status change.
  store.user.find((u) => u.id === manager.user.id).isActive = false;
  assert.equal((await post(createRequest(managerCookie))).status, 401);
});
