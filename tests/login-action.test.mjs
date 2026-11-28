import assert from "node:assert/strict";
import { test } from "node:test";
import { initialLoginState, submitLogin } from "../app/login/login-submission.ts";

function data(email = " STAFF@EXAMPLE.TEST ", password = " secret ") {
  const result = new FormData();
  result.set("email", email);
  result.set("password", password);
  return result;
}

test("invalid form fields return errors without calling authentication", async () => {
  const state = await submitLogin(initialLoginState, data("invalid", ""), async () => {
    assert.fail("Invalid input must not call authentication");
  });
  assert.ok(state.errors.email.length);
  assert.ok(state.errors.password.length);
  assert.equal(state.success, false);
  assert.deepEqual(state.values, { email: "invalid" });
});

test("successful form action normalizes email and never returns password", async () => {
  const state = await submitLogin(initialLoginState, data(), async (input) => {
    assert.deepEqual(input, { email: "staff@example.test", password: " secret " });
    return { error: null };
  });
  assert.deepEqual(state, {
    values: { email: "staff@example.test" },
    errors: null,
    error: null,
    success: true,
  });
});

test("credential failures retain email, use a generic error, and omit password", async () => {
  const state = await submitLogin(initialLoginState, data(), async () => ({
    error: { message: "Sensitive internal reason" },
  }));
  assert.equal(state.success, false);
  assert.match(state.error, /Check your email and password/);
  assert.deepEqual(state.values, { email: " STAFF@EXAMPLE.TEST " });
  assert.ok(!JSON.stringify(state).includes("Sensitive internal reason"));
  assert.ok(!JSON.stringify(state).includes(" secret "));
});

test("network failures allow retry and never expose exception details", async () => {
  const state = await submitLogin(initialLoginState, data(), async () => {
    throw new Error("Sensitive connection details");
  });
  assert.equal(state.error, "Unable to connect. Please try again.");
  assert.equal(state.success, false);
  assert.ok(!JSON.stringify(state).includes("Sensitive connection details"));
});
