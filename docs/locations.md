# Locations — create and list

## Scope and user flow

An active manager follows Locations from home to `/manager/locations`. The page
shows existing locations and a name/optional-description form. Submission uses
the established shadcn/Zod/next-form/useActionState/Server Action pattern. After
success, the form clears, a confirmation appears, and the list is revalidated.
Assignments, editing/deletion, retirement, and staff-facing location pickers are
outside this slice. Existing working staff routes are not moved.

## Acceptance criteria

1. Anonymous page visits redirect to login; active staff redirect home without
   receiving location-management data. Queries and mutations enforce manager
   permissions server-side; hiding navigation is not the authorization boundary.
2. Each submission reloads current session/role/active status, so an expired,
   deactivated, or demoted manager cannot use a stale form.
3. Validate a trimmed non-blank name (up to 100 characters) and optional trimmed
   description (up to 2,000 characters). Empty description becomes database null.
   Keep location names non-unique, matching the approved database schema.
4. Derive createdById from the authenticated user ID. Ignore untrusted FormData
   identity fields; never forward them into a database write.
5. Return field-specific errors, generic safe failures, disabled pending controls,
   a spinner, and accessible feedback/focus. Preserve name/description on failure;
   clear them on success. Do not claim creation succeeded if the write failed.
6. List newest locations first with ID as tie-breaker, name, description, and
   creation time. Show a useful empty state and server-side pages of 20 with total
   count. Invalid page inputs fall back to 1; out-of-range pages clamp to the last.
7. Fresh navigation/reload reads stored locations. Success revalidates the list;
   on an older page, show a first-page link to see newly created records.
8. Database failures use an error boundary/retry instead of leaking raw errors or
   showing a misleading empty list.

## Implementation plan

- `lib/authorization.ts`: generic active-manager policy; preserve existing account
  policy exports as a compatibility alias, avoiding duplicated permission rules.
- `lib/validations/locations.ts`: shared Zod creation and pagination rules.
- `lib/locations`: testable listing/submission adapters and form-state types.
- `app/lib/session.ts`: manager guard; `app/lib/locations.ts`: server-only Prisma
  queries and write integration.
- `app/manager/locations`: page, form, Server Action, and route error boundary.
- `app/page.tsx`: manager-only Locations link.
- Tests and relevant architecture/schema/decision/progress/AI-prompt docs.
- No schema migration or real demo-location creation is required by implementation.

## Verification plan

Run isolated validation/permission/pagination/submission tests and existing tests,
lint, and production build. Reuse the rollback-only database suite for persistence
and constraints. Check anonymous page access on the production server. Authenticated
browser success/list-refresh requires an authorized session; record any gaps rather
than claiming unperformed checks.

## Implemented behavior and results

- `/manager/locations` is linked from the manager home page. Page data access uses
  `requireManagerUser`; every submission independently calls `getActiveUser` and
  the shared manager policy. Staff page visits redirect home; anonymous/inactive
  visits redirect to login. A denied action returns a safe state message.
- Form uses shadcn Field/Input/Textarea/Spinner/Card, next/form, useActionState,
  and a real Server Action. Creator identity is not a form field.
- Empty/omitted description becomes null. Names may repeat. Success clears the
  form and calls `revalidatePath("/manager/locations")`; a newest-page link handles
  users currently viewing older pages.
- List uses a repeatable-read transaction for consistent count/page rows,
  newest-first `(createdAt DESC, id DESC)`, 20 rows per page, and bounded page input.
  Creation dates are displayed in UTC; this does not settle reporting timezone.
- Read failures reach the route's error boundary; retry and safe write failures
  are provided. Database errors are not represented as an empty successful list.
- `pnpm test`: all 42 tests passed, including 12 new validation/submission/page
  tests. Existing staff/auth workflow tests passed after sharing manager policy.
- `pnpm test:db:locations`: passed after extending the rollback-only suite to
  create through the submission helper, reject spoofed creator identity, and read
  stored ordered rows. All synthetic rows rolled back and absence checked.
- `pnpm lint` and `pnpm build` (including TypeScript) passed.
- Production HTTP smoke checks passed for anonymous normal/invalid-page visits:
  redirected to login with no form or location records exposed.
- Authenticated browser form validation, navigation, creation, and automatic
  list-refresh still need manual verification. Direct browser staff-page denial
  was not exercised; permission tests check the underlying policy/action.
- No schema migration, bootstrap, persistent demo data, or existing-record changes.
  Assignment management, location editing/deletion, unique-name policy, rate limits,
  and idempotency controls remain out of this slice.

## Owner verification and next slice

The owner reported successful location creation and persistence after reload.
That is user-reported verification, not an agent browser test. Assignment
management has subsequently been added at `/manager/assignments`; its separate
scope, tests, and remaining browser checks are in `docs/location-assignments.md`.
