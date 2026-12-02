# Server-side item discovery (requirement 6)

## Approved behavior and acceptance criteria

- One shared list at `/stock` for all active users, with case-insensitive literal
  substring search over name/SKU, category, location, active/archived/all status,
  and at-or-below-reorder filters. Sort name, on-hand or reorder level in either
  direction. Default active items, name ascending, page size 20.
- Owner explicitly selected location-specific semantics: a selected location
  scopes displayed on-hand, numeric stock sorting and low-stock comparisons to
  that location. Without it use global totals. Include never-stocked/zero-stock
  catalogue items, not only items with movements at that location.
- Low-stock means onHand <= reorderLevel in the current scope, including equality
  and zero. This view filter is NOT the global alerts/dismissal feature.
- Use ledger-derived SQL numeric contributions for all four movement kinds and
  both transfer effects. Aggregate/filter/sort/count/page in PostgreSQL. Do not
  download the catalogue/ledger to filter in React or persist balances.
- Literal search treats `%`, `_`, backslash and quotes as text, not wildcards/SQL.
  Validate UUID filters, enum sorts/status/direction, search max 200 characters
  and page bounds. Invalid filters show feedback without broadening results;
  invalid page falls back to 1, out-of-range page clamps to the last.
- Fixed allowlisted ORDER BY fragments; all values parameterized. Stable ID
  tie-breaker, exact numeric sorting (not text), consistent count/rows in one
  repeatable-read transaction. Transfers cancel in global stock totals.
- GET search form persists query state in URLs; applying filters resets page.
  Pagination preserves all filters, with match count, selected scope and useful
  empty/error/loading/pending states. Existing archived=true links remain valid.
- Category/location pickers load minimal reference rows only. Manager management
  page links to the shared discovery view; create/edit permissions are unchanged.

## Files and verification plan

Add validation/URL helpers, parameterized SQL/read service under lib, shadcn GET
filter form/pending submit component, and update guarded app/lib/stock and list
page/manager link. No schema migration or new dependency.
Add isolated parse/URL/SQL/pagination tests and rollback-only database tests for
all filters/sorts/directions, combinations, exact quantities, zero/equality,
location/global scope, literal search, stable pages/counts and malformed values.
Run tests/lint/build and anonymous HTTP checks; authenticated browser filtering
remains unverified unless actually exercised. Preserve real inventory/accounts.

## Implemented behavior and verification

- Shared `/stock` catalogue now includes GET search/filter/sort form and bounded
  result table with category, unit, exact on-hand/reorder values and archive state.
  Both roles use it; manager item management links to it.
- `lib/validations/item-discovery.ts`: schema, legacy URL mapping, literal LIKE
  escaping and pagination URLs. Invalid filters have field feedback and no result
  query; stale reference UUIDs are checked on the server rather than shown as
  zero-stock results. Unknown extra query keys are ignored.
- `lib/items/discovery.ts`: parameterized SQL with filtered candidates, local/
  outgoing/incoming ledger contribution UNION ALL, numeric sums, left join for
  zero-stock items, optional low-stock comparison, numeric ORDER BY and LIMIT/
  OFFSET. Cast exact numeric values to text only in the projection, not ordering.
- `app/lib/stock.ts`: auth before reference/data reads, repeatable-read transaction,
  sequential queries on one connection. Count/rows share the same SQL predicate
  builder and snapshot. UI uses reference rows plus current page only.
- All 92 default tests passed (seven discovery tests). Lint and production build/
  TypeScript passed. Anonymous normal/filter/malformed/legacy-archive HTTP checks
  redirect to login without catalogue rows, filter forms or reference options.
- `pnpm test:db:discovery` passed twice (second with extra combined/local-sort
  cases). Rollback-only fixtures verified active/archived/all, name/SKU search with
  mixed case, literal `%`/`_`/backslash/quotes, every category/scope, all movement
  effects, global transfer cancellation, never-stocked zeros, equality at reorder,
  location-dependent low-stock, all three sorts both directions, stable ID ties,
  combined filters, exact >18-digit balances, stable pages and matching totals.
- Synthetic accounts/categories/locations/items/ledger rows deliberately rolled
  back; absence checked afterward. No existing records changed, migrations,
  new dependencies, app deployment or commit.

## Limits and next checks

Authenticated browser filter/apply/back/forward/pagination and cross-role display
remain manual checks. This is not a dashboard/alert implementation: the filtered
low-stock view uses chosen scope, while implemented persistent alerts use global
totals (see `docs/low-stock-alerts.md`).
Numeric comparisons are per item; unit labels are not converted or aggregated
across different items.

Reference picker rows are unpaged, appropriate to the short category list/small
location set. Substring ILIKE and repeated aggregation can be expensive at 100x
ledger/catalogue size; no production load benchmark or search-index migration was
performed. Measure before adding trigram indexes or more complex queries. Never
replace the immutable ledger with a mutable on-hand source of truth.
