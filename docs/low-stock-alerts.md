# Persistent global low-stock alerts

## Approved policies and acceptance criteria

- Active items only; on-hand is summed across ALL locations and <= reorder is low.
  This is independent of the location-scoped catalogue filter.
- All active users see the alerts page and navigation count; only active managers
  dismiss. Dismissal is shared across all users/managers.
- One open episode per item. Dismissal hides that episode while stock remains low;
  repeated reads/transfers/edits while low must never recreate it.
- Movement recovery above reorder resolves the episode, even if no alert page was
  read between movements. A later fall to/below reorder creates a fresh episode.
- Owner approved immediate threshold reevaluation on reorder changes. Archive
  resolves an open episode and excludes the item; restore reevaluates and starts
  a fresh episode if low. New zero-stock active items are low, including reorder 0.
- Episode changes occur in the SAME transaction as Item changes/audit or ledger
  insertion, under existing actor -> item locks. Failure rolls back everything.
- Dismissal rechecks active-manager status and locks the item before changing the
  expected episode UUID. A stale form cannot dismiss a newer episode; repeat
  dismissals on the same open episode are harmless.
- The episode stores lifecycle/dismissal identity and timestamps, never stock.
  Partial unique index enforces one unresolved episode/item. Restrictive FKs keep
  item/manager references and a CHECK pairs dismissedAt/dismissedById.
- Migration backfills current active low-stock items once, with no invented
  historical crossings/dismissals. Lock item/ledger tables during the backfill for
  a consistent initial state. Do not mutate existing inventory/ledger rows.
- `/alerts`: paged visible episodes, exact global stock/reorder, item/category/unit,
  start time, shared-dismissal explanation and real manager dismissal form.
  Shared root navigation shows visible count; failures show unavailable, never fake 0.
- Revalidate root layout after mutations that can affect alerts and dismissal.
  No read-time creation, cron, email, or mutable quantity cache.

## Files and verification

Prisma model/relations and additive migration; lib/alerts lifecycle/global totals/
query/dismissal/state/submission; shared validation; transaction hooks in item and
movement services; guarded app/lib/alerts; alerts page/action/form/error; global
navigation/layout; tests and existing architecture/schema/decisions/plan docs.
No new dependency.

Use isolated-schema real DB tests for migration backfill, complete dismissed-low/
recovery/drop cycles, reorder/archive/restore, role/stale/concurrent dismissal,
no read-side writes, exact totals, constraints, persistence across clients, and
atomic rollback. Do not apply app/production migration without confirmation.
Record actual test results and browser verification gaps.

## Implemented and verified

- Added LowStockEpisode and `20261201000200_low_stock_alerts`, including one-open-
  episode partial unique index, paired dismissal CHECK, restrictive FKs, and
  one-time global-stock backfill under item/ledger table locks.
- `lib/alerts/*` provides exact global sums, lifecycle synchronization, read-only
  count/pagination and guarded/stale-safe dismissal. Item create/reorder/archive/
  restore and all movement inserts synchronize episodes inside their transaction.
  Actor -> item locks serialize threshold crossings with dismissals.
- `/alerts` is available to active users; only managers get dismissal controls.
  Shared root navigation shows the undismissed active-item count on every page.
  Database failure shows Unavailable, never fake zero. Mutations revalidate the
  root layout as well as their affected pages.
- All 104 isolated tests passed, including nine alert policy/global-sum/submission/
  permission/error/read-only-query tests. Lint and production build/TypeScript pass.
- `test:db:alerts` passed twice in isolated schemas (second expanded): backfill of
  existing low/high/archived items, dismissed-low persistence, recovery/drop with
  no intervening page read, exact decimals/global transfer neutrality, reorder
  changes, archive/restore, inactive/staff denial, stale forms, competing manager
  dismissals, concurrent threshold-crossing debits, fresh-client persistence,
  constraints/pagination and rollback when episode persistence fails.
- Existing isolated-schema stock concurrency suite passed with the new hooks.
  Both temporary test schemas were removed and absence checked.
- After migration, rollback-only item, history, catalogue and discovery suites
  also passed. Synthetic inventory/accounts were rolled back; none retained.
- Anonymous production-mode `/alerts` and invalid/out-of-range-page requests
  redirect without episodes, dismissal forms or private nav counts.

## Approved migration and rollout status

Owner explicitly chose **Apply migration now**, then said **continue**.
Confirmed this was the sole pending migration and applied it to the configured
public database using migrate deploy; regenerated Prisma Client. All seven
migrations are applied and Prisma diff reports no difference.

Read-only catalogue checks verified the table's CHECK/FKs/partial unique index.
A repeatable-read global-stock comparison found **13 low active items and 13 open/
visible episodes, zero mismatches** at verification time. Backfill initialized new
alert state; no existing Item/StockMovement records were modified.

Restart the dev server to discard its cached Prisma Client. The updated app has
NOT been deployed by the assistant. Deploy the updated services alongside this
migration before recording further production mutations: old app versions do not
maintain episode transitions and could miss a recovery/drop. No automatic app
deployment or commit was performed.

Authenticated browser badge refresh/dismiss/reload/recovery/reappearance still
requires verification. No browser credentials were used. Other browsers see
changes on their next navigation/refresh; realtime push is not implemented.

## Boundaries

The catalogue's location-specific low-stock filter is separate from these global
episodes. Never initialize/reopen episodes on ordinary reads. Direct privileged
SQL/Prisma writes bypassing shared item/movement services do not maintain episodes;
future import paths must reuse the services. The partial unique index protects
one-open-episode structure, not every possible administrative state change.
No stored balances, email, cron, dashboard or CSV added in this slice.
