# Append-only stock ledger

## Approved behavior and acceptance criteria

- One permanent StockMovement per receipt, issue, transfer or signed adjustment.
  Quantities are Decimal(18,3); no editable/persisted on-hand balance.
- Receipt/issue/adjustment use locationId only. Transfers use distinct source/
  destination only. Positive quantities except signed nonzero adjustments.
  Only adjustments have a required meaningful reason (max 2,000 characters).
- Active managers act everywhere. Active staff receive/issue at assigned locations
  and transfer only when assigned to BOTH endpoints; no staff adjustments.
- All new movements reject archived items. Issues, negative adjustments and
  transfers must leave every affected location at least zero, including managers.
- Shared service: validate -> transaction READ COMMITTED -> lock/recheck actor ->
  idempotency lookup -> lock item -> validate archive/locations/assignments ->
  aggregate ledger -> validate resulting balances -> insert -> commit.
  Existing assignment changes lock the assignee user row; item archive uses the
  item row. All movement writers must use this locking protocol.
- Unique requestId: same actor and normalized payload returns the existing row;
  changed actor/payload conflicts. Replay is not a new mutation, so may return an
  old movement even after archive/unassignment, but still requires an active actor.
  UI rotates the key only after success. Bounded retries for P2034/P2002; ambiguous
  network failures are not blindly retried. Resubmit with the same requestId.
- Database CHECKs enforce finite/nonzero/sign/location/reason shape; restrictive
  FKs and triggers reject UPDATE/DELETE/TRUNCATE. Owners can still alter schema.
- Stock = receipts - issues + incoming transfers - outgoing transfers + signed
  adjustments. Grouped SQL numeric sums and exact scaled BigInt arithmetic;
  convert Decimal sums with toFixed(3), never Number or floating-point arithmetic.
- `/stock` paged catalogue and `/stock/[id]` stock positions, movement form and
  oldest-first paged movement history for signed-in active users. Read-only stock/
  history is available across locations; assignment restricts mutations. Staff
  location choices show assignments; service independently checks submitted IDs.
  Archived items remain inspectable but have no new-movement form.
- Item audit timeline remains separate. Manager item detail links to stock.
  No CSV, alerts, dashboard, notes or full discovery filters in this slice.

## Changes and verification plan

Prisma model/relations + additive SQL migration; lib/stock validation/state/service/
balance helpers; guarded app/lib/stock queries; app/stock pages, Server Action,
shadcn form/error states; navigation links; isolated tests; isolated-schema DB
tests with real concurrent connections and committed synthetic fixtures.
Apply all migrations only inside a uniquely named temporary test schema, then
remove that schema. Do not migrate the configured public/production schema
without separate confirmation. No live account or real inventory test edits.

Test shape/sign/precision and identity validation, role/assignment/archive rules,
all movement balances, zero/negative boundaries, duplicate/replay/conflicts,
concurrent debit/transfer and archive/assignment races, immutability/FKs and
failed writes leaving no rows. Run default tests, lint/build and HTTP access smoke
tests; distinguish those from authenticated browser validation.

## Implemented files and verification

- `prisma/schema.prisma` and `20261201000100_stock_ledger/migration.sql`: enum,
  table, request uniqueness, timeline/location indexes, CHECKs, restrictive FKs
  and mutation-rejection triggers. Prisma Client regenerated.
- `lib/stock/*` and `lib/validations/stock.ts`: shared service, balance aggregation,
  validation, state/submission helpers. Actor then item locking matches existing
  assignment/item services. Retry at most three attempts, only P2034/P2002.
- `app/lib/stock.ts` and `app/stock/*`: guarded paged reads, shadcn forms/Server
  Action, balances and history, empty/error/loading states, UTC dates. Home links
  both roles to stock; manager item pages link to movement history. Item lifecycle
  revalidation now includes stock pages so archived forms are refreshed.
- `pnpm test`: 76 passed, including eight new stock tests for decimal/sign/shape,
  authorization/submission, identity forgery, replay/error states and bounded retry.
- `pnpm test:db:stock`: passed twice, with expanded tests on the second run. Applies
  all six migrations in a freshly generated synthetic schema and uses real commits
  and concurrent connections. Verified all four movement types, both-endpoint staff
  permissions, active status, archive protection, exact/zero/negative boundaries,
  idempotency replay/conflict races, concurrent issue/transfer overspending,
  opposite-direction transfers, waited-on archive/unassignment changes, rollback
  after insertion, and aggregate precision above 20 significant digits.
- Database tests rejected malformed/raw rows, Prisma/raw UPDATE/DELETE/TRUNCATE,
  and referenced entity deletion. SQL-only protections were exercised directly.
- Temporary schema was dropped and absence verified. Public tables were not
  migrated or edited; no real accounts or inventory were changed.
- Lint, production build/TypeScript and anonymous production-mode HTTP checks
  passed. Anonymous normal/archive/detail/invalid-ID requests redirect to login
  without stock data/forms. No authenticated browser test has been run.

## Deployment gate and limitations

The owner explicitly approved migration with “migrate”. Applied
`20261201000100_stock_ledger` to the configured app/public database using migrate
deploy and regenerated Prisma Client. All six migrations are now applied; Prisma
schema diff reports no difference. Read-only catalogue checks verified the table,
both enabled immutability triggers, both payload/finite CHECKs, five restrictive
foreign keys and the unique requestId index. No inventory records were inserted
or modified. Authenticated workflow verification and app deployment remain pending.

Commands used from the application directory:

```sh
pnpm exec prisma migrate deploy --config prisma7.config.ts
pnpm exec prisma generate --config prisma7.config.ts
```

Restart an existing dev server after generation to clear its cached Prisma client.
The production build generates the client but deliberately does not migrate.
No app deployment or commit has been made.

Read-only stock/history is available to all active users; only writes are limited
by location assignment. Names and unit labels in history are current metadata,
not historical snapshots; quantities do not undergo conversion when unit labels
change. Location/low-stock/search/sort discovery was implemented in a subsequent
slice (see `docs/item-discovery.md`). Persistent global alerts were subsequently
implemented in `docs/low-stock-alerts.md`; item/movement transactions now sync
episodes atomically. CSV and dashboard remain out of scope.
Position/picker location lists are unpaged for this small
distributor; counts and histories are paged. Large ledgers will need measured query
optimization. No mutable balance source or cached totals were introduced.

Direct SQL/Prisma INSERT outside the shared service can bypass authorization/
balance checks. All app/import writers must use recordMovement and the actor/item
locking protocol; the database protects shape and immutability, not aggregate
non-negativity against a privileged arbitrary insert. A database owner can also
disable triggers; do not claim tamper resistance against administrative access.

## pg overlapping-query warning fix

Owner reported the pg deprecation warning when opening stock detail. The three
balance groupBy calls used Promise.all inside one interactive transaction, which
shares a single connection. Changed readStockBalances to await each query before
starting the next, retaining the same transaction snapshot, locks and exact sums.
Added a regression fake that rejects overlapping calls and verifies signed
receipt/issue/adjustment/transfer effects. All 77 tests, lint, production build/
TypeScript and the isolated-schema stock concurrency suite passed. No migration
or existing inventory changes. Authenticated browser confirmation remains pending.
