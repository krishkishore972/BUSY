# Plan

Answer each of these, in your own words.

- How did you break the work into sessions?
- What order did you build in, and why that order?
- What did you estimate versus what it actually took?
- What did you cut when you ran short?

## Current step — User contract

- Start the database design with users because later movements and audit records
  need stable actor identifiers.
- Add the `Role` enum and `User` fields, including enabled-by-default `isActive`.
- Regenerate Prisma contract artifacts locally; do not apply database changes.
- Authentication library, password hashing, sessions, location assignments, and
  other inventory models remain pending. Account requirements are not complete.
- No reliable actual duration recorded for this step; do not invent one.
- Verification: `pnpm contract:emit`, `pnpm exec tsc --noEmit`, and
  `git diff --check` passed. No database connection or database behavior tests
  were performed. Contract emission reported that optional Prisma agent skills
  are not synced; no skill synchronization was performed.

## Follow-up — remove Prisma 8

- Owner requested removal of Prisma ORM v8 after discussing Better Auth adapter
  compatibility.
- Remove Prisma 8 dependencies, configuration, runtime client, generated artifacts,
  onboarding guide, and contract emission script.
- Preserve the User design in `docs/schema.md`. Keep PostgreSQL, `.env`, `pg`,
  and `dotenv`; do not connect to, reset, or modify the database.
- Replacement ORM/database integration and authentication remain pending.
- Verification after removal: TypeScript (`pnpm exec tsc --noEmit`), ESLint
  (`pnpm lint`), and `git diff --check` passed; the lockfile contains no Prisma
  references. No database operations or production build were run.
- pnpm also pruned a locally installed `better-auth` package that was not declared
  in the current `package.json`. Its earlier terminal installation is not reflected
  in this workspace manifest; reinstall deliberately when resuming authentication.

## Current step — restore User model with Prisma 7

- The owner installed Prisma 7.10.1, its client/PostgreSQL adapter, and Better Auth.
- Recreate the same User fields and Role enum in `prisma/schema.prisma`, translating
  UUID generation, native types, and updated timestamps into Prisma 7 syntax.
- Keep the existing generator/output and `prisma7.config.ts` configuration.
- Validate and generate locally; do not connect to or migrate the database.
- Authentication remains incomplete: `app/lib/auth.ts` references an undefined
  `prisma` variable, and Better Auth's credential/session schema is still pending.
- Verification: Prisma validation and client generation passed with
  `--config prisma7.config.ts`; `git diff --check` passed. TypeScript failed on
  existing integration issues: undefined `prisma` in `app/lib/auth.ts` and an
  unresolved `../generated/prisma/client` import in `app/lib/prisma.ts`. The
  configured generator writes to the application-root `generated/prisma` folder,
  not `app/generated/prisma`. These files were not modified in this schema step.

## Current step — migrate Better Auth schema

- Owner requested migration after generating Better Auth models and fixing client
  imports. Inspected database schema read-only: only migration metadata existed.
- Preserved the already-applied empty `0_init`; created and applied the new
  transactional `20261128000100_better_auth` migration and PostgreSQL migration lock.
- Corrected session/account user foreign keys to native UUID, removed redundant
  User.passwordHash, and configured Better Auth to generate UUIDs.
- Verification passed: migration deploy, client generation, migration status,
  live-database/schema diff (no differences), TypeScript, and ESLint.
- No database reset, inventory data deletion, sign-up/login test, or production
  build was performed. Active-user and inventory authorization checks remain pending.

## Current step — login and logout

- Documented the flow and acceptance checks in `docs/authentication.md` before
  implementation.
- Added `/login`, protected `/`, logout, loading/error feedback, a fresh active-user
  server lookup, and rejection of inactive users at session creation.
- Reused Better Auth and Prisma; fixed the duplicate auth-client initialization
  and localhost URL fallback, added server-only guards and development client reuse.
- Disabled public registration pending controlled account provisioning.
- Added Node built-in endpoint tests with isolated memory storage: five passed.
- TypeScript, ESLint, and production build passed. HTTP smoke checks confirmed
  login rendering and anonymous redirection without protected content.
- No production/database records were created, removed, or edited. Live PostgreSQL
  login/logout, browser interactions, and deactivation during an existing live
  session remain unverified. Full role authorization remains outside this slice.
- Next smallest task: agree on controlled account provisioning and test both roles
  against PostgreSQL, then build manager/staff authorization helpers.
- Actual duration was not reliably recorded; no estimate-versus-actual claimed.

## Follow-up — shadcn/ui components

- Owner requested shadcn/ui instead of the custom button component.
- Reused the existing `base-nova` Button and theme; added Input, Label, and Card
  through the installed shadcn CLI. Preserved the owner's component configuration.
- Removed `app/logout-button.tsx`; logout is now a form in `app/logout-form.tsx`
  composed from the shared shadcn Button. Login and error retry use that Button too.
- Preserved pending/error handling, input labels/autocomplete, and auth behavior.
- TypeScript, ESLint, all five auth endpoint tests, and production build passed.
- Browser interaction/visual checks were not run for this UI change. Live database
  login verification remains pending. No schema or database changes.

## Follow-up — Zod validation

- Reused installed Zod; added a shared login schema and inferred `LoginInput`.
- Integrated schema parsing into login submission and Better Auth's before hook,
  with field errors, accessible associations, and first-invalid-field focus.
- Email is trimmed/lowercased; passwords are preserved exactly. Invalid direct
  requests fail without a session; registration password rules are not imposed.
- Added three schema tests and two endpoint tests. All ten tests passed, along
  with lint, TypeScript, production build, and whitespace checks.
- Fixed an initial hook implementation that mutated ctx.body without returning
  Better Auth's required context override; normalization tests caught the bug.
- No database changes. Browser-level validation/focus interactions and live
  authenticated PostgreSQL checks remain unverified.

## Follow-up — shadcn Next.js form pattern

- Owner supplied the form example and https://ui.shadcn.com/docs/forms/next.
- Refactored login to `next/form`, React `useActionState`, shadcn Field/Error/
  Spinner, and a footer submit button. Installed Field/Spinner and their Separator
  dependency without overwriting existing primitives.
- Followed the guide's real Server Action pattern, calling Better Auth server API
  with `nextCookies` integration. Kept testable state handling separate.
- Return only email/errors/success; never retain passwords in action state.
- All 14 tests, lint, and production build (including TypeScript) passed.
- Browser verified empty submission, spinner/disabled state, field errors,
  accessibility attributes, and email focus. No database records modified.
- Successful PostgreSQL/browser login and session-cookie propagation remain pending
  an authorized account. Verify Server Action abuse protection before release.

## Current step — manager-only account creation

- Owner approved manager-only staff provisioning and a one-time first-manager
  script after discussing the first-account bootstrap problem.
- Documented endpoint inputs/outputs, permissions, edge cases, and acceptance
  checks in `docs/account-provisioning.md` before implementation.
- Added strict Zod account/bootstrap validation, current-role/session checks,
  same-origin JSON enforcement, transactional Better Auth creation, and duplicate/
  bootstrap guards. Public signup remains disabled; no staff-creation UI.
- Added `pnpm bootstrap:manager` and sanitized environment placeholders; added tsx
  for script execution. Did not edit `.env` or create real accounts.
- Verification: 23 tests passed; TypeScript, lint, and production build passed.
  Bootstrap with deliberately empty credential environment values correctly
  refused before database access. No schema migration needed.
- Live PostgreSQL creation, transaction rollback, concurrent provisioning, and
  preservation of a real manager session remain unverified.
- Next: owner sets private bootstrap variables and runs the manual command, then
  verifies manager login and staff creation against PostgreSQL.

## Bootstrap debugging — missing auth-model IDs

- Owner reported bootstrap failure with an SSL warning and sanitized generic error.
- Read-only checks confirmed database access, no schema drift, unused manager email,
  successful Better Auth initialization, lookup, and hashing.
- Rollback-only synthetic reproduction revealed `PrismaClientValidationError`:
  Account.id was missing. Added UUID v7 Prisma defaults for Account/Session/
  Verification and regenerated the client; database schema diff remained empty.
- Live rollback-only verification passed manager/staff creation, credentials,
  no provisioning sessions, sign-in/session creation, and Verification ID default.
  Confirmed zero remaining diagnostic records; did not retry real credentials.
- All 24 automated tests, lint, build/TypeScript, and schema-diff checks passed.
- Next: owner reruns bootstrap and signs in. HTTP/browser and concurrency
  provisioning checks remain pending.

## Current step — manager-only Create staff page

- Owner reported successful manager login and approved the page/workflow slice.
- Documented acceptance checks before coding. Added `/staff/new` page, shadcn
  form, typed password-free state, and Server Action using the existing provisioner.
- Added manager home navigation and shared staff-creation permission policy.
  Both the action and endpoint reload current actor status/role; stale form access
  alone does not authorize creation.
- Added five form-state tests and one isolated Better Auth workflow test.
- All 30 tests, lint, and production build/TypeScript passed. Production HTTP
  smoke check confirmed anonymous page redirect and no exposed staff form.
- Verified creation, duplicate rejection, staff login/denial, manager-session
  preservation, and disabled public signup in isolated memory—not live PostgreSQL.
- No real accounts created, existing records changed, or schema migration.
- Authenticated browser form/live action verification remains pending. Next:
  owner uses Create staff from the manager home page, then verifies staff login
  and duplicate feedback before starting location/assignment models.
