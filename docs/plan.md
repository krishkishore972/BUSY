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
