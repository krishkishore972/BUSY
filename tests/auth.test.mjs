import assert from "node:assert/strict";
import { test } from "node:test";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { createAuthOptions } from "../app/lib/auth-options.ts";

const origin = "http://localhost:3000";
const email = "staff@example.test";
const password = "Test-only-password-123!";

async function setup() {
  const store = { user: [], account: [], session: [], verification: [] };
  let active = true;
  const options = createAuthOptions(async () => active);
  const common = {
    ...options,
    baseURL: origin,
    secret: "test-only-secret-not-for-production-1234567890",
    database: memoryAdapter(store),
    rateLimit: { enabled: false },
    logger: { disabled: true },
  };
  // Provision only in isolated memory; production still disables registration.
  const provisioning = betterAuth({
    ...common,
    emailAndPassword: { ...options.emailAndPassword, disableSignUp: false },
  });
  await provisioning.api.signUpEmail({
    body: { name: "Test Staff", email, password },
  });
  const auth = betterAuth(common);
  return {
    auth,
    setActive(value) { active = value; },
  };
}

function request(auth, path, { body, cookie } = {}) {
  return auth.handler(new Request(`${origin}/api/auth${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      origin,
      ...(body ? { "content-type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }));
}

test("active user signs in, reads session, logs out, and cannot reuse the session", async () => {
  const { auth } = await setup();
  const response = await request(auth, "/sign-in/email", { body: { email, password } });
  assert.equal(response.status, 200);
  const cookies = response.headers.getSetCookie();
  assert.ok(cookies.some((cookie) => /httponly/i.test(cookie)));
  const cookie = cookies.map((value) => value.split(";")[0]).join("; ");
  const sessionResponse = await request(auth, "/get-session", { cookie });
  const session = await sessionResponse.json();
  assert.equal(session.user.email, email);
  assert.equal(session.user.role, "STAFF");
  assert.equal(session.user.isActive, true);

  const logout = await request(auth, "/sign-out", { cookie, body: {} });
  assert.equal(logout.status, 200);
  const afterLogout = await request(auth, "/get-session", { cookie });
  assert.equal(await afterLogout.json(), null);
});

test("anonymous requests have no session", async () => {
  const { auth } = await setup();
  const response = await request(auth, "/get-session");
  assert.equal(await response.json(), null);
});

test("invalid password and unknown account both fail without creating a session", async () => {
  const { auth } = await setup();
  for (const body of [
    { email, password: "incorrect-password" },
    { email: "missing@example.test", password },
  ]) {
    const response = await request(auth, "/sign-in/email", { body });
    assert.equal(response.status, 401);
    assert.equal(response.headers.getSetCookie().length, 0);
  }
});

test("inactive account cannot create a session even with valid credentials", async () => {
  const { auth, setActive } = await setup();
  setActive(false);
  const response = await request(auth, "/sign-in/email", { body: { email, password } });
  assert.equal(response.status, 401);
  assert.equal(response.headers.getSetCookie().length, 0);
});

test("public registration is disabled", async () => {
  const { auth } = await setup();
  const response = await request(auth, "/sign-up/email", {
    body: { name: "Other", email: "other@example.test", password, role: "MANAGER" },
  });
  assert.equal(response.ok, false);
});

test("direct sign-in requests enforce shared Zod validation", async () => {
  const { auth } = await setup();
  for (const body of [
    { email: "not-an-email", password },
    { email, password: "" },
    { email, password: 123 },
  ]) {
    const response = await request(auth, "/sign-in/email", { body });
    assert.equal(response.status, 400);
    assert.equal(response.headers.getSetCookie().length, 0);
  }
});

test("direct sign-in normalizes email on the server", async () => {
  const { auth } = await setup();
  const response = await request(auth, "/sign-in/email", {
    body: { email: " STAFF@EXAMPLE.TEST ", password },
  });
  assert.equal(response.status, 200);
});
