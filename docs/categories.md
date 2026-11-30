# Manager category management

## Scope and acceptance criteria

- Active managers open `/manager/categories` from home. Anonymous/inactive visits
  redirect to login; staff redirect home. Queries and every mutation independently
  enforce manager access server-side.
- List categories newest first, with name, creation date, edit control, count, and
  server-side pages of 20. Useful empty/loading/error states; invalid page numbers
  fall back to 1 and out-of-range pages clamp to the last.
- Create/edit category name using shadcn Field/Input/Spinner and next/form,
  useActionState, Zod, and real Server Actions.
- Name is trimmed, non-blank, up to 100 characters; preserve display case.
- SQL lower(name) uniqueness remains authoritative for insert/update races. Show
  a helpful name-field error for case-insensitive conflicts.
- createdById is derived from the current active-manager session on creation;
  renaming preserves the original creator/ID and all Item category relationships.
  Ignore request-supplied creator/role fields.
- Mutation transaction reloads current active-manager role while holding a user
  row lock. Edit validates category UUID and reports missing/stale records safely.
- Preserve failed form input; clear the create form after success and keep the
  saved edit name. Display pending states and accessible field/status feedback.
  Revalidate the list after success. No raw database errors in form state.
- No category deletion/retirement, item CRUD, item auditing, bulk import, or public
  category API in this slice. No schema migration or persistent test records.

## Files and implementation plan

Add category schema/state/submission/transaction service under lib, guarded server
query under app/lib, and list/form/actions/error route under app/manager/categories.
Reuse generic manager policy. Extract the existing page-of-20 helper to a shared
pagination module while retaining old location exports for compatibility.
Add home navigation, default isolated tests, rollback-only catalog DB coverage, and
update architecture/schema/decisions/progress/AI-prompt docs.

## Verification plan

Run default tests, explicit rollback-only catalog tests for real create/edit/
duplicates/permissions/retained creator and item links, lint/build/TypeScript, and
anonymous production-page checks. Authenticated browser validation/create/edit/
automatic-refresh/reload checks remain pending unless actually exercised.

## Implemented behavior and results

- `/manager/categories` is linked from the manager home page. Its data operation
  guards active-manager access before count/row reads. Page uses Suspense around
  request-bound auth/database work and a route-specific error/retry boundary.
- Create form and per-row expandable edit forms share one shadcn/useActionState
  component. Each input/form has a distinct ID; field errors and status feedback
  are accessible. Successful create clears its name; edit retains the saved name.
- Server Actions choose create/edit, reload current user, validate input, and call
  a mutation transaction that locks/rechecks the active manager. Creation derives
  its creator from the actor; updates change only name, preserving ID/creator.
- Case-insensitive SQL unique conflicts are name-field errors on both paths;
  missing category IDs and unexpected failures have safe messages.
- Shared `lib/pagination.ts` supplies existing page-of-20 behavior. Old location
  helper/schema exports remain aliases, so existing callers keep working.
  Categories use consistent count/rows and newest-first stable ordering.
- All 59 default tests passed, including eight new category validation/state tests.
  ESLint and production build/TypeScript passed after fixing an explicit type
  narrowing for the parsed edit ID.
- `pnpm test:db:catalog` passed real service create/edit, stored ordered reads,
  duplicate create/edit, case-only rename, missing record, inactive/non-manager
  denial, retained original creator, and unchanged linked Item categoryId, in
  addition to existing constraints. Synthetic data rolled back; absence checked.
- `pnpm test:db:locations` also passed after shared pagination extraction.
- Production HTTP smoke checks passed: anonymous normal/invalid-page category
  requests redirect to login without forms or category records.
- No schema migration, persistent demo categories, or existing-record changes.
- Authenticated browser validation/pending/create/edit/list-refresh/reload remain
  manual checks. Concurrent HTTP load and optimistic edit-conflict detection were
  not tested/implemented; category edits are last-write-wins.
- No deletion, category audit log, item mutations, or optional features added.
