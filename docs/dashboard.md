# Inventory dashboard (requirement 8)

## UI refresh — Phase 2

Dashboard presentation now uses icon-led metric cards, an amber nonzero reorder
state, focused page actions, clearer category/location tables and teal/orange
unit-specific charts. Exact quantities, all eight weeks, the IST snapshot time
and chart data tables remain visible; duplicate site names carry location UUIDs.
No reporting SQL, stock semantics or clock boundaries changed.

128 existing tests and three server-rendered presentation tests passed. The
presentation tests are included in `pnpm test`. Authenticated desktop/mobile
visual review remains pending. See `docs/ui-refresh.md`.

## Approved scope and acceptance criteria

- Existing `/` landing page becomes the dashboard for all active users. Preserve
  sign-out, stock navigation, identity/role information and manager tools.
- Business timezone **Asia/Kolkata**, week starts **Monday**, confirmed by owner.
- Active-item count and globally at/below-reorder count use active items only.
  Low-stock count includes dismissed episodes; do not substitute visible alerts.
- Movement count today counts business operations (one transfer = one movement).
  Distinct items this week uses COUNT(DISTINCT itemId), not movement count.
  Historical movement metrics include archived items.
- Activity windows use local day/Monday midnight, lower bound inclusive, captured
  report time exclusive. Exclude future activity. Eight-week chart covers this
  week so far plus the previous seven Monday-based weeks, including empty weeks.
- Owner approved separate stock breakdowns and receipt/issue chart series per
  exact unit label. Never add litres to pieces or do implicit unit conversion.
- Current stock tables use active items, grouped by category+unit and location+unit.
  Include zero-stock active items in category totals and zero/empty reference
  groups with clear labels. Archived inventory remains available elsewhere.
- Charts show receipt/issue quantities only, not transfers/adjustments. Those kinds
  still count as activity. Separate unit charts, accessible exact-value tables and
  honest no-activity states. Classify historical quantities by current item unit
  label; no retrospective conversion or historical-unit snapshot is invented.
- All counts/aggregation/date boundaries are computed in PostgreSQL from the
  immutable ledger, not persisted balances or a downloaded catalogue. Exact
  decimal strings to UI; numeric conversion only for bounded graphic coordinates.
- One repeatable-read transaction and captured clock per report; sequential
  queries avoid overlapping calls on one pg connection. Current positions include
  all ledger rows committed in that snapshot; this is not a historical-stock API.
- Auth guard before DB reporting. Useful loading/error/empty states. Stock/item
  actions already invalidate root layout; no new writes or read-time reconciliation.

## Files and verification plan

Add lib/dashboard reporting-window/SQL/read helpers, guarded app/lib/dashboard,
dashboard cards/tables/server SVG chart component and integrate app/page.tsx.
Reuse existing app/error and Suspense. No migration/dependency.
Add isolated SQL/window-contract/display-math tests and explicit rollback-only
PostgreSQL tests with fixed clocks for IST midnight, Sunday/Monday, year boundary,
all movement types, exact quantities, mixed units, archive/dismissal semantics,
distinct-item counts and eight-week zero filling. Preserve real inventory and
report actual browser/performance limits.

## Implementation and verification

Implemented on the existing `/` page:

- `lib/dashboard/reporting-window.ts` computes IST day/Monday boundaries and the
  eight week slots in PostgreSQL. It returns explicit UTC ISO boundary strings and
  labels so Date serialization/decoding cannot shift instants in a non-UTC session.
- `lib/dashboard/read-dashboard.ts` builds five sequential parameterized queries:
  window, headline counts, category stock, location stock and weekly volumes. All
  exact decimals stay strings until display; only bounded SVG coordinates use Number.
- `app/lib/dashboard.ts` checks the active session before opening one
  repeatable-read transaction with the captured report clock.
- `components/dashboard/` renders the cards, unit-separated category/location tables
  and one server SVG plus exact-value table per receipt/issue unit. Existing home
  identity, logout, stock link and manager tools remain.
- No schema, migration, dependency or stored balance was added.

Verified on 2 December 2026:

- `pnpm test`: **110 passed, 0 failed**, including six new isolated dashboard tests
  for SQL contracts, sequential query execution, exact quantities, empty results,
  invalid clocks/counts and chart scaling.
- `pnpm test:db:dashboard`: **1 passed, 0 failed**. The rollback-only suite deliberately
  set the session timezone to America/New_York and checked IST midnight, Sunday/
  Monday and year boundaries; baseline-relative headline deltas; dismissed episodes
  not reducing true low stock; archived items excluded from current stock but
  included in activity; one transfer counted once; distinct item counts; exact
  mixed-unit category/location balances; zero/empty groups; eight zero-filled weeks;
  historical receipt/issue volumes; and aggregated precision beyond one movement.
  Synthetic users/categories/items/locations/movements/episodes were confirmed
  absent after rollback.
- `pnpm lint` passed. `pnpm build` passed Prisma generation, Next.js compilation and
  TypeScript.
- Anonymous production-mode HTTP check: `/` returned the streamed login redirect
  and no dashboard/stock data; `/login` and anonymous `/alerts` also returned the
  guarded login flow. No authenticated browser session was exercised.
- Owner's signed-in browser reported a hydration mismatch from SVG `<title>`
  elements. React 19 treats `<title>` as document metadata and hoists it, so the
  chart now uses the SVG `aria-label`/`desc` plus the exact-value table. Default
  tests, lint and production build/TypeScript were rerun successfully after the fix.

Known limits and pending checks:

- Authenticated browser re-check of the rendered dashboard, responsive tables,
  chart descriptions and navigation links is still pending.
- No production deployment was made, so the live URL does not yet prove this slice.
- No large-data performance measurement was made. Ledger aggregation and deep
  reporting remain the likely scaling cost.
- Historical receipt/issue quantities use each item's current unit label; changing
  an item's unit does not reconstruct historical units.
- The current stock tables intentionally show active inventory only; archived stock
  remains in history and activity metrics.
- CSV item import, bulk receipt import and the stock export are implemented;
  authenticated browser upload/download remains pending.
