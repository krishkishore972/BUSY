# Login and logout

## Scope and flow

Use the existing Better Auth/Prisma integration. An existing active user enters
email and password at `/login`, submits a Next.js Server Action, receives a cookie-backed session, and lands on
`/`. The server verifies the session and current account status before showing
the user's name/email/role. Logout revokes the session and navigates to `/login`.
Anonymous or inactive users cannot see the protected home page. Existing signed-in
active users visiting `/login` are redirected home.

This slice does not provide account provisioning, public registration, password
reset, email verification delivery, or inventory role permissions. Disable public
sign-up for now; do not create users with direct database password writes.
Account provisioning must be designed separately. This task creates no demo accounts.

## Acceptance checks

UI convention: use the existing shadcn/ui `base-nova` setup for Button, Input,
Field, Spinner, and Card primitives. Replace the custom logout-button component with a
logout form composed from shadcn Button; retain submission, pending/error, and
navigation behavior. No authentication or database behavior should change.

Validation: share a Zod login schema between the login Server Action and Better Auth's
server-side sign-in hook. Normalize email by trimming/lowercasing; reject invalid
email, missing/non-string inputs, and empty passwords. Preserve passwords exactly,
including spaces; do not impose new-account password-strength rules on login.
Show field-level errors with `aria-invalid`/`aria-describedby` and focus the first
invalid field. Direct invalid requests must fail before creating a session.
The server hook returns the normalized body through Better Auth's supported
`context.body` override. Both browser and direct requests normalize whitespace
and case for otherwise valid email addresses.

1. Email/password inputs have labels, autocomplete, required validation, and a
   pending state that prevents duplicate submissions.
2. Valid credentials for an active account create a session and navigate home.
3. Invalid credentials return a generic error without disclosing account existence.
   Network/server errors allow retry without leaking exception details.
4. Visiting `/` without a valid session redirects to `/login` server-side.
5. Inactive users cannot obtain a new session; deactivation of a signed-in user
   prevents further protected page reads through a fresh database check.
6. An active signed-in user visiting `/login` is redirected home.
7. Logout revokes the session before navigation; failure stays visible with retry.
8. The previous token no longer authenticates after logout.
9. Browser authentication requests use the current origin; no localhost deployment
   fallback or private environment variables are included in browser code.
10. Public email/password sign-up is disabled. Never trust client-supplied roles
    or active status.

## Implementation and verification approach

- Keep runtime session reads behind Suspense because Cache Components is enabled.
- Use Better Auth's server sign-in API and browser sign-out endpoint with HTTP-only cookies;
  do not store credentials or session tokens in browser storage.
- Check active status at session creation and on protected server reads.
- Exercise authentication endpoints with an isolated in-memory adapter and Node's
  built-in test runner; no live PostgreSQL records are created by tests.
- Live UI/database verification requires an authorized provisioned account.
- Future server actions, API handlers, and inventory data queries must call the
  server authorization helper themselves; protecting one page is not global
  authorization.

## Verification results

- `pnpm test`: five in-memory endpoint tests passed: successful login/session/
  logout with revoked-token rejection, anonymous session read, incorrect password
  and unknown account, inactive account session rejection, and disabled sign-up.
- `pnpm exec tsc --noEmit`, `pnpm lint`, and `pnpm build` passed.
- Production HTTP smoke check on port 3100 passed: `/login` renders the labeled
  password form; anonymous `/` redirects to `/login` without protected content.
- First smoke-check attempt failed because the temporary server had a one-second
  timeout; restarted with a longer timeout and the check passed.
- Successful browser login/logout against PostgreSQL, signed-in login-page
  redirection, UI error/retry interactions, and deactivation during an existing
  live session have not been exercised. These remain manual/integration checks.
- In-memory tests do not validate Prisma's adapter or database connectivity.
- Node 24 runs these tests with built-in TypeScript stripping. It emits a
  module-type warning for the imported TypeScript options module; tests pass.
- `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` must be configured server-side for
  the deployment origin. No environment secrets were changed in this task.
- There is no protected inventory API yet. Better Auth's own session endpoint
  is not a substitute for the fresh active-user check in `getActiveUser`.

## shadcn/ui follow-up

The login form uses shadcn Input, Label, and Button inside a Card. Logout lives
in `app/logout-form.tsx`, a form using the shared Button, rather than the removed
custom `LogoutButton`. Error retry also uses shadcn Button. Existing authentication
behavior is unchanged. TypeScript, lint, all five endpoint tests, and build passed
after conversion; browser interaction/visual verification has not been rerun.

## Zod follow-up verification

Next-form UI requirement: use `next/form` with React `useActionState`, shadcn
FieldGroup/Field/FieldLabel/FieldError, and a Card footer submit button with Spinner.
Follow https://ui.shadcn.com/docs/forms/next using a real `"use server"` action.
Validate there and call `auth.api.signInEmail` with request headers; Better Auth's
`nextCookies` plugin forwards session cookies. Logout still uses the browser client.
Validation and credential/network failures return
structured state with only the email retained; never return/store the password in
form state. Focus invalid inputs, disable submission while pending, and navigate
home only on success. No bug-report fields or character counters belong in login.

`lib/validations/auth.ts` exports `loginSchema` and its inferred `LoginInput`.
The form uses schema errors instead of browser-native validation popups, while
retaining required/email attributes. Field errors are associated with their inputs.
Server validation remains mandatory and independent of the browser.

All ten tests passed: the original auth cases plus email normalization, malformed/
missing/non-string inputs, unchanged password content, no signup-strength policy
on login, and direct server validation/normalization. Lint, TypeScript, and
production build passed. Browser focus/error interactions were not exercised.
An initial failed normalization test exposed that mutating the middleware body
was insufficient; returning `context.body` fixed it. No live data was changed.

## Next.js forms guide implementation

Reference: https://ui.shadcn.com/docs/forms/next

- `app/login/login-form.tsx`: `next/form`, `useActionState`, shadcn Card/Field/
  FieldGroup/FieldLabel/FieldError/Input/Spinner, and footer submit button.
- `app/login/login-action.ts`: real `"use server"` action that invokes Better
  Auth using request headers. `nextCookies()` in the auth configuration forwards
  cookies into the action response.
- `app/login/login-submission.ts`: typed state and testable validation/submission
  logic. It retains email, returns field or generic errors, and never returns
  password, tokens, or raw auth exceptions.
- Success navigates home; no success toast is added immediately before navigation.
  Unlike the bug-report demo, passwords are not preserved in returned state.
- React resets uncontrolled fields after action completion; email is restored via
  returned values/defaultValue. Password must be re-entered after a failed submit.
- All 14 tests passed: seven auth endpoint tests, three schema tests, four action
  state tests. ESLint and production build (including TypeScript) passed.
- Browser checked on the local production server: form rendering, footer submit,
  pending spinner, disabled controls, empty-field errors, `aria-invalid`, and
  first-invalid-field focus. The invalid submission did not invoke sign-in.
- Successful live PostgreSQL sign-in, cookie propagation, and the complete browser
  logout flow remain unverified pending an authorized account. In-memory tests
  cover the underlying session/revocation behavior, not the Next.js cookie plugin.
- Before production, verify abuse protection specifically for the Server Action;
  do not assume HTTP auth-route rate limiting automatically covers server API calls.
