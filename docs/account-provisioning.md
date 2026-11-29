# Manager-controlled account provisioning

## Approved behavior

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
- No UI, password-reset/invitation email, role promotion, or location assignment is
  included in this endpoint slice. No account is created merely by adding the code.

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
