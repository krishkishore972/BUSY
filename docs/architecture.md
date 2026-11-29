# Architecture

Answer each of these, in your own words, once the system has taken real shape.

- What are the moving pieces, and how do they talk to each other?
- Where does each piece run?
- What is the request path for one representative user action, end to end?
- What did you decide *not* to build, and why?

## Authentication slice

```text
Browser /login (LoginForm, next/form + useActionState)
  -> Next.js login Server Action -> shared Zod validation
  -> Better Auth server API + nextCookies plugin
  -> Prisma adapter -> PostgreSQL user/account/session tables
  -> HTTP-only session cookie
  -> full navigation to /
  -> Server Component -> getActiveUser -> Better Auth session + current User read
  -> minimal name/email/role returned to protected page
```

Next.js runs server-rendered pages, the login Server Action, and auth route handlers. Only the login
form/logout button and Better Auth browser client run in the browser. Prisma and
the server auth/session modules are marked server-only. In development, reuse the
Prisma client across hot reloads to avoid extra connection pools.

Better Auth rejects session creation for inactive users through a database hook.
Protected server reads independently query current active status. Role and active
status are server-owned additional fields, not accepted from registration input.
No inventory role authorization is implemented yet.

The login action returns only email, errors, and success status; it never returns
passwords or session tokens. Better Auth's `nextCookies` plugin sets the browser
session cookie from server API calls. The UI follows the shadcn Next.js forms guide
with FieldGroup, FieldError, Spinner, and a Card footer submit button.

Logout posts to Better Auth's sign-out endpoint and navigates only after success;
the server revokes the session. Navigation replaces the current page and starts a
fresh request rather than reusing cached authenticated route state. Request-bound
session reads are inside Suspense boundaries for Next.js Cache Components.

No custom password hashing, localStorage tokens, public registration UI, account
provisioning, or inventory dashboard was added. Public sign-up is disabled.
`docs/authentication.md` lists acceptance checks and verification limitations.
Deployment remains planned, not verified by the successful local production build.

## Account provisioning

`POST /api/staff` checks same-origin JSON, authenticates with the public Better Auth
instance, then reloads role/status from Prisma. Only active managers reach account
creation. Shared Zod validation accepts name/email/password and rejects unknown
fields. The endpoint always chooses STAFF; it returns an explicit safe user subset.

An internal, unmounted Better Auth instance creates credentials inside a Prisma
transaction with signup permitted but auto-login disabled. It never forwards
Set-Cookie, so the manager is not switched into the staff account. Advisory locks
serialize same-email creation. The public auth instance still disables signup.

The manual bootstrap uses the same transaction service with a fixed MANAGER role,
a global first-manager lock, and guards against any existing manager/account.
It reads private environment variables and is never executed by deployment/build.
No schema change is needed. Verification/limits and usage are documented in
`docs/account-provisioning.md`; live database creation has not been tested.

## Manager staff-creation UI

```text
Manager home -> /staff/new
  -> server session/current-role check (inside Suspense)
  -> shadcn CreateStaffForm + useActionState
  -> createStaffAction (Server Action)
  -> submitCreateStaff: current actor lookup + shared permission policy + Zod
  -> provisionAccount(prisma, input, "STAFF")
  -> safe name/email confirmation (no credentials or cookies)
```

The page and action both check permissions. The JSON endpoint reuses the same
permission policy and active-user lookup, while preserving its Origin/JSON
requirements. The action calls the existing service directly rather than fetching
its own HTTP endpoint. `getActiveUser` accepts optional request headers for route
reuse and always reloads current active status and role.

Initial name/email are retained on errors; passwords are never placed in returned
state and are cleared by the action-form reset. No database/schema change.
Authenticated UI/live action integration is still pending; isolated auth workflow
and anonymous production-page redirect checks passed.
