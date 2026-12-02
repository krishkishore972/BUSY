# Manager item management

## Approved slice and acceptance checks

Manager-only `/manager/items` lists active items by default, archived/all by filter,
with server-side pages of 20 and match count. Create on the list; open an item
for edit, archive/restore, and paginated immutable audit history with actor/time.
No stock ledger, stock filters, staff notes, CSV, or deletion in this slice.

- SKU/name/unit are trimmed and non-blank (max 100/200/100); description is trimmed,
  required text but may be empty (max 2,000). Category must be an existing UUID.
- Reorder input is an exact non-negative decimal string: at most 15 integer digits
  and 3 fractional digits, no signs/exponents/rounding. Leading zeros accepted.
- Create records all editable fields in a CREATED snapshot. Each actual field
  change records one FIELD_CHANGED event. Decimal values use canonical strings;
  category changes record IDs, not reconstructed historical labels.
- Actor and creator come from the session; previous values come from the locked
  database row. Category selection is validated on the server. Case-insensitive
  duplicate SKUs yield field feedback, including duplicates of archived items.
- Item mutation and events commit or roll back together. Recheck active manager
  under user lock; lock item before reading old values/updating. Concurrent edits
  serialize but remain last-write-wins (no optimistic conflict UI).
- Archive/restore changes only archivedAt, preserves identity/history, records
  lifecycle events with JSON-null/string timestamps. Repeated requests are no-ops.
  Archived records remain editable; future movement writers must reject them.
- Never persist/edit on-hand quantity, delete items, or rewrite events.
- Useful loading/empty/error/pending/field/status feedback. Revalidate list/detail
  after successful actions. Preserve failed values. Display dates as UTC.

## Files and test plan

Add shared validation/state/submission/mutation code under lib/items and
lib/validations; guarded queries under app/lib; list/detail/forms/actions/error
under app/manager/items; home navigation; isolated tests; explicit rollback-only
database suite for create/edit/lifecycle, permission rechecks, exact decimals,
duplicates, unchanged saves, and rollback if event insertion fails.
Update architecture/schema/decisions/plan/AI-prompt docs. No migration required.

## Implemented and verified

- Home links to `/manager/items`; list/status pages and item detail/history queries
  guard active-manager access server-side. Repeatable-read count/row transactions
  keep page totals consistent. Detail IDs are validated after permission checks.
- Shared shadcn forms use next/form/useActionState, Server Actions and Zod. Create
  redirects to the saved item; other successes revalidate list/detail. No categories
  yields a link to category management and disables creation.
- `changeItem` locks/rechecks the actor and locks existing items before reading
  previous values. Inserts/updates and history share one transaction. Creation
  snapshots all six fields; edit emits only changed fields; lifecycle is idempotent.
  Audit timestamps are set server-side after lock acquisition rather than using
  PostgreSQL's earlier transaction-start timestamp on waited operations.
- Exact reorder strings remain strings until Prisma Decimal persistence; equivalent
  numeric formatting does not create events. Archived SKU uniqueness remains global.
- Timeline displays actor's current name, UTC timestamp, kind, field and JSON old/new
  values; oldest-first pages of 20 with deterministic ID tie-breaker. Category values
  are IDs; labels are not reconstructed or snapshotted. No audit editing controls.
- `pnpm test`: 67 passed (eight item tests added).
- `pnpm test:db:items`: passed real service create/edit/all six field events,
  archive/restore/repeat no-ops, unchanged edit, exact decimals, archived editing,
  permissions, stale IDs/category, duplicates and rollback on audit-write failure
  for create/edit/archive/restore. Synthetic rows deliberately rolled back and
  absence checked. A savepoint wrapper keeps service transactions within the outer
  rollback-only test; injected audit failures exercise rollback.
- Existing `test:db:item-history`, `test:db:catalog`, and `test:db:locations` suites passed again.
  Lint, production build/TypeScript, and anonymous production-mode HTTP checks passed.
  List/filter/detail/invalid-ID anonymous requests redirect without exposing data.
- First test run failed on a TypeScript constructor parameter property unsupported
  by Node strip-only mode; changed to an explicit property assignment. First build
  also found the deliberately failing Prisma test double needed an explicit
  unknown cast. Both checks passed after fixes.

## Remaining verification and limits

Authenticated browser create/edit/reload, pending/reset behavior and cache refresh
remain manual checks; no real account was created for browser testing. Concurrent
HTTP writers were not load-tested; locking is implemented, but stale forms remain
last-write-wins. Direct Prisma/SQL Item writes outside the service do not auto-audit;
all future imports/seed/mutation routes must reuse the service or equivalent atomic
policy. Existing unaudited Items are not backfilled. No stock-movement archive
enforcement can be claimed before the ledger/movement service exists.

This completes the requested item-management implementation and database checks,
not all assignment discovery/history requirements. Stock ledger and staff notes
were implemented in subsequent slices, followed by server-side stock filters/
sorting/search (see `docs/item-discovery.md`) and persistent global alerts
(see `docs/low-stock-alerts.md`). CSV and dashboard remain separate work. No migration,
deployment, production settings changes, retained demo data, or commit was made.

## Reported create failure — investigation

Owner reported generic save feedback with a successful HTTP 200 Server Action
response. That HTTP status is not mutation success. Screenshot shows an unselected
category, but isolated validation must return a field error in that case.
Added a regression for blank category on create/edit and sanitized server error
classification (operation, session/validation/mutation stage, Error/TypeError,
Prisma P-code only). Never log raw exception messages/stacks, sessions or form data.
The rollback-only database lifecycle suite passed again during investigation;
the actual browser failure is not reproduced or claimed fixed. Need the new
`[items] Unexpected submission failure` terminal line from a failed submission.
Verification: all 68 isolated tests, lint, and production build/TypeScript passed.
