import assert from "node:assert/strict";
import { test } from "node:test";
import { loginSchema } from "../lib/validations/auth.ts";

test("login normalizes email but preserves password exactly", () => {
  assert.deepEqual(
    loginSchema.parse({ email: " STAFF@Example.Test ", password: " secret " }),
    { email: "staff@example.test", password: " secret " },
  );
});

test("login rejects missing, malformed, and non-string credentials", () => {
  for (const input of [
    {},
    { email: "", password: "secret" },
    { email: "not-an-email", password: "secret" },
    { email: "staff@example.test", password: "" },
    { email: 123, password: "secret" },
    { email: "staff@example.test", password: null },
    { email: "staff@example.test", password: ["secret"] },
  ]) {
    assert.equal(loginSchema.safeParse(input).success, false);
  }
});

test("login does not impose signup password-strength rules", () => {
  assert.equal(
    loginSchema.safeParse({ email: "staff@example.test", password: "a" }).success,
    true,
  );
});
