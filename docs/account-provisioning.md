# Manager-controlled account provisioning

## Approved behavior

### Create staff page acceptance criteria

- An active manager reaches `/staff/new` from a Create staff link on the home page.
  Anonymous visits redirect to login; staff visits redirect home without the form.
- Follow shadcn Next.js forms: next/form, useActionState, Server Action,
  Field/FieldError/Input/Spinner/Card, and Zod-derived input/state field types.
- Name, email, and initial password are required. No role selector; server always
  creates STAFF. Never return passwords/hashes/tokens in action state.
- Recheck the current session, role, and active status on every submission, not
  only when the page loads. Share permission policy with the existing endpoint.
- Show accessible field errors, pending/disabled states, safe duplicate/failure
  messages, and a success confirmation with the created name/email.
- Preserve name/email on failure; clear sensitive/password inputs after submission.
  After success, clear the form so the manager can create another account.
- Creation must not change the manager session. Verify staff login, duplicate
  rejection, staff-creation denial, and blocked public signup with isolated tests.
- No staff listing, editing, deletion, location assignment, or real demo-account
  creation is included. Keep existing database data and owner changes intact.

Planned changes for this slice: shared staff-creation permission policy and action
helper under `lib/accounts`, page/form/state/action under `app/staff/new`, current
user helper, endpoint policy reuse, manager home link, tests, and docs.

Public Better Auth signup stays disabled. An existing active manager may create
STAFF accounts through `POST /api/staff`. The caller cannot select role, active
status, verified-email status, or any other privileged field. Creating staff
must not replace the manager's session or sign in as the new account.

Bootstrap the first manager with a manually run local script, not a public route.
Read name/email/password from environment variables. Refuse if any manager already
exists or the email belongs to an existing account, including staff. Never silently
promote an existing account, overwrite credentials, or print secrets.

## Endpoint contract and acceptance checks

- Require same-origin `Origin` and JSON content type; cross-origin/missing-origin
  requests fail with 403. Do not enable CORS.
- Anonymous/missing or inactive account: 401. Active staff: 403.
- Read current role/status from PostgreSQL, not request fields or stale session data.
- Accept only `{ name, email, password }`, validated with Zod. Name is trimmed and
  non-blank, email trimmed/lowercased, password preserved with Better Auth's default
  8–128 character policy. Invalid/extra fields or malformed JSON: 400.
- Existing email: 409 without changing records. Serialize same-email creation
  attempts and create user/credential together in a transaction.
- Success: 201 with only id/name/email/role/isActive. No password, credential hash,
  token, or Set-Cookie response. Other failures return a generic 500.
- Manager bootstrap is atomic and serializes concurrent attempts. Use Better Auth
  for hashing/credential creation; never implement custom password hashing.
- The manager UI is documented below. Password-reset/invitation email, role
  promotion, and location assignment are outside this slice. Adding code alone
  does not create accounts.

## Planned files

Shared Zod schemas under `lib/validations`, testable HTTP handler/provisioning
helpers under `lib/accounts`, `app/api/staff/route.ts`, a manual script under
`scripts`, and Node tests. Update package scripts, sanitized env example, and
the assignment documentation. Do not run the bootstrap or edit `.env` in this task.

## Bootstrap usage

Locally set these in your private `.env` (placeholders are in `.env.example`):

```dotenv
DATABASE_URL="your-postgresql-connection-string"
BETTER_AUTH_SECRET="a-private-random-secret-of-at-least-32-characters"
BETTER_AUTH_URL="http://localhost:3000"
BOOTSTRAP_MANAGER_NAME="Your name"
BOOTSTRAP_MANAGER_EMAIL="your-manager-email"
BOOTSTRAP_MANAGER_PASSWORD="your-private-password"
```

Run manually from the application root:

```sh
pnpm bootstrap:manager
```

Then sign in at `/login`. Remove the three `BOOTSTRAP_MANAGER_*` values from your
environment after success. The command fails if any manager exists (even inactive)
or that email belongs to any user; it never converts staff into a manager.
Recovery/additional managers need a separately approved process.

The script uses `tsx` to load Prisma's generated TypeScript client and extensionless
internal imports. It is not run during build, install, deployment, or migrations.
No credentials are passed on the command line or printed.

## Create staff after signing in

From the same-origin browser, using the manager's existing session:

```js
const response = await fetch("/api/staff", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    name: "Staff name",
    email: "staff@example.com",
    password: "a-private-initial-password",
  }),
});
const result = await response.json();
```

Browser fetch sends the same-origin session cookie and Origin automatically.
Do not paste real passwords into shared console recordings or commit them.
Non-browser clients must supply the session cookie and matching Origin explicitly.
Missing/wrong JSON content type returns 415. Public
`POST /api/auth/sign-up/email` remains disabled.

The internal Better Auth instance permits signup only for trusted server/script
calls. It has `autoSignIn: false`, no `nextCookies` plugin, and a fixed role default
with `input: false`. It is never mounted on an HTTP auth route. The outer Prisma
transaction owns both user and credential writes; advisory transaction locks
serialize same-email requests and first-manager bootstrap attempts. Querying an
existing account is case-insensitive to avoid promoting a legacy case variant.

## Verification and limits

- All 23 tests passed: existing login coverage, handler permissions/origin/JSON/
  validation/response allowlisting/errors, memory-backed Better Auth hashing and
  server-owned role defaults, and mocked bootstrap refusal paths.
- TypeScript, ESLint, production build, and whitespace checks passed.
- Bootstrap with deliberately empty name/email/password exited 1 before creating
  a Prisma client or connecting to the database, as expected.
- Live PostgreSQL creation/rollback/concurrency and manager cookie preservation
  have not been exercised. No real manager or staff account was created.
- Endpoint tests inject actor lookup and account creation; they do not prove
  production session lookup or Prisma transaction behavior. Memory tests exercise
  Better Auth creation but not its PostgreSQL adapter.
- No UI yet. Initial-password delivery, forced password rotation, password reset,
  invitation emails, account-creation audit records, rate limits, and request-size
  limits remain follow-ups. Use only a trusted demo environment until reviewed.

## Bootstrap failure correction

The owner's first real invocation failed because Account.id lacked a Prisma
default while Better Auth's Prisma adapter omitted that value in UUID mode.
The generic script error initially obscured this; the SSL-mode warning was
separate, and connectivity, schema alignment, user lookup, and hashing all passed.

Added Prisma UUID v7 defaults to Account, Session, and Verification and regenerated
the client. No SQL schema difference or migration is required. The ID-default
regression test brings the automated suite to 24 passing tests; lint and production
build (including TypeScript) passed.

A live PostgreSQL rollback-only diagnostic with synthetic credentials verified
manager/staff creation, credential records, no provisioning sessions, password
login/session creation, and Verification ID defaults. Deliberate rollback left
zero diagnostic users/verifications. This supersedes the earlier absence of live
creation-path coverage, but not the remaining HTTP/browser, committed bootstrap,
or concurrency test gaps. The owner's manager credentials were not used to retry
bootstrap and no real manager account was created by the agent.

The SSL warning concerns a future driver behavior change. Where supported by the
provider, explicitly using `sslmode=verify-full` preserves certificate verification;
do not disable TLS or certificate verification to fix an ID-generation failure.
The private `.env` was not changed.

## Manager Create staff page

Open `/staff/new` from **Create staff** on the manager home page. Anonymous users
are redirected to `/login`; staff are redirected home. The form uses a real Server
Action and shadcn Card/Field/FieldError/Input/Spinner with `useActionState`.
Enter full name, email, and an initial 8–128 character password. Successful
submission confirms the created name/email and clears the form. On failure,
name/email are retained, passwords are not. Duplicate email is a field error;
unexpected failures have generic retry messages.

The Server Action and JSON endpoint share `staffCreationAccessError`; both reload
current user state through `getActiveUser` and call the same `provisionAccount`
service with a fixed STAFF role. The page check is not the only security boundary.
The action uses Next.js's built-in Server Action origin protections; the JSON
endpoint retains its explicit Origin/content-type checks. No self-HTTP request is
needed to reuse the service.

### Verification

- Owner **reported** successful real inventory-manager login before requesting
  this page. This is user-reported evidence, not a browser test performed here.
- All 30 automated tests passed, including five new form-submission tests and an
  isolated full workflow test using Better Auth's memory adapter.
- Workflow verified: manager login -> staff creation -> unchanged manager session
  -> duplicate rejection -> staff login -> staff creation denied -> public signup
  denied -> inactive-manager session denied. No live database records were created.
- Form tests cover invalid input, reauthorization of anonymous/staff/inactive
  actors, normalization, safe confirmation, cleared successful values, duplicate
  field errors, and safe failures. Passwords/tokens are never returned in state.
- ESLint and production build (including TypeScript) passed.
- Production HTTP smoke check passed: anonymous `/staff/new` redirects to login
  without exposing the staff form or password input.
- Authenticated browser form interaction/success/duplicate handling and live
  PostgreSQL creation through this Server Action remain to be manually verified.
  Memory/dependency-injected tests do not prove those integration layers.
- No schema migration, bootstrap rerun, or existing-user modification in this task.
- No staff list/edit/delete UI yet. Secure initial-password delivery, rotation,
  invitation/reset, audit events, and abuse/request limits remain follow-ups.
