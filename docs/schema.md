# Schema

## CSV import and export — no schema migration

The export reads existing Item, Category, Location and StockMovement tables. It
cross-joins items and locations to emit every pair, including archived items and
zero balances, and left-joins exact ledger contribution totals. Item/location UUIDs
accompany names because location names are not unique.

No export table, stored balance, materialized view or migration was added. The
query is read-only and runs in one repeatable-read transaction. At much larger
scale, materializing all item/location pairs in memory and the ledger aggregation
are the first costs; stream the response or define a bounded export policy after
measurement.

Imports also reuse the existing tables. Item import writes Item + ItemEvent through
`changeItem`; receipt import writes StockMovement through `recordMovement`. Both
run one transaction per row, so a failed row leaves no partial write while earlier
rows remain committed. No import-batch table was added: results are returned
synchronously and the browser state is not resumable. See `docs/csv.md`.

## Dashboard reads — no schema migration

Requirement 8 reports are derived from the existing Item, Category, Location and
StockMovement tables. No dashboard snapshot, current-stock column, materialized
view or unit-conversion table was added. One repeatable-read transaction runs five
sequential queries against a captured clock.

- Headlines: active-item count, global at/below-reorder count, movements since IST
  midnight, and distinct items since Monday. Low stock includes dismissed episodes;
  activity includes archived-item history and counts a one-row transfer once.
- Current stock: active items only, grouped by category+unit and location+unit.
  Transfers net to zero globally and contribute outgoing/incoming effects at
  locations; signed adjustments contribute to both. Exact `numeric` sums are
  projected as text and never persisted.
- History: receipt/issue quantities only for the current week plus seven previous
  Monday-based weeks, cross-joined with all eight slots per observed unit. Empty
  weeks show zero. Historical rows use the item's current unit label; no historical
  unit snapshot exists.

The timezone/week interpretation is resolved as Asia/Kolkata with Monday starts.
At 100x data the ledger aggregations and report-time scans are the likely first
costs; index/query optimization should follow measurement rather than introducing
a mutable balance source.

## Demo catalogue data — no schema change

Owner-approved manual seed added 4 clearly marked demo categories and 12 DEMO-
items through existing services. Each new Item has one manager-attributed CREATED
event; no stock movements, accounts or locations were added. No on-hand value
was stored: the new items' zero stock is derived from an empty ledger.
Rerun skips existing names/SKUs instead of overwriting them; read-only persistence/
history checks passed. See `docs/demo-catalog.md`.

## Item discovery reads — no schema migration

Requirement 6 now queries the existing Item/Category/Location/StockMovement tables.
CTEs filter catalogue candidates, UNION ALL local/outgoing/incoming contributions,
sum exact numerics and left join missing balances as zero. No on-hand column,
balance table or materialized stock source was added.

Owner approved location-specific displayed stock/sort/reorder comparison when a
location is selected, including never-stocked items; otherwise use global totals.
This is separate from global low-stock alert semantics. Filter/reference validation
and fixed SQL sort choices live in application code; count/rows use repeatable-read
consistency and stable ID ties. Parameterized literal ILIKE over name/SKU requires
no new extension. Existing item/movement indexes help candidate/ledger joins, but
substring search and numeric aggregate sorting need measurement at larger scale.
See `docs/item-discovery.md`; rollback-only DB tests passed without changing schema
or retaining synthetic inventory.

Answer each of these, in your own words.

- Table by table: what columns and types does each one have?
- Which relationships are one-to-many, and which are many-to-many?
- Which constraints are enforced by the database, and which by application code — and why did you draw the line there?
- What did you deliberately denormalise?
- What would break first if this had 100x the data?

## Full database design — existing tables and proposed inventory schema

**Status:** mixed implemented schema and design proposal. User, Session, Account,
Verification, Location, LocationAssignment, Category, Item, ItemEvent,
StockMovement and LowStockEpisode exist in `prisma/schema.prisma` and the configured
app database. The owner has
reported successful manager login and staff creation; that is user-reported
workflow evidence. Historical verification notes below describe earlier steps.
The original design-only step made no database changes. The subsequent approved
location/assignment migration is recorded below.

### Entity inventory

| Entity / conceptual table | Status | Purpose |
| --- | --- | --- |
| User / `user` | Existing | Person, role, enabled status |
| Session / `session` | Existing | Signed-in session |
| Account / `account` | Existing | Password credentials/provider identity |
| Verification / `verification` | Existing | Better Auth verification records |
| Location / `location` | Implemented | Physical place holding stock |
| LocationAssignment / `location_assignment` | Implemented | Staff-to-location many-to-many link |
| Category / `category` | Implemented | Manager-maintained item grouping |
| Item / `item` | Implemented | Product catalogue, reorder threshold, archive status |
| StockMovement / `stock_movement` | Implemented and migrated | Immutable receipt, issue, transfer, or adjustment |
| ItemEvent / `item_event` | Implemented | Immutable creation, field-change, archive, and note timeline |
| LowStockEpisode / `low_stock_episode` | Implemented and migrated | Global low-stock lifecycle and shared dismissal state |
| ImportBatch | Optional | Persisted CSV import summary, only if resumable/history UX is approved |
| ImportRowResult | Optional | Persisted per-row outcomes; not necessary for synchronous reports |

There are **11 core tables, all applied**. Optional import
tables are not required to satisfy per-row CSV feedback. Roles and movement kinds
can be PostgreSQL enums, not separate tables. MVP unit of measure can be an Item
field; a conversion/unit catalogue is optional later work.

### Proposed relationships

```mermaid
erDiagram
    User ||--o{ Session : has
    User ||--o{ Account : authenticates_with
    User ||--o{ LocationAssignment : assigned_staff
    Location ||--o{ LocationAssignment : has_staff
    User ||--o{ LocationAssignment : assigned_by
    User ||--o{ Location : creates
    User ||--o{ Category : creates
    User ||--o{ Item : creates
    Category ||--o{ Item : groups
    Item ||--o{ StockMovement : movement_history
    User ||--o{ StockMovement : records
    Location o|--o{ StockMovement : single_location
    Location o|--o{ StockMovement : transfer_source
    Location o|--o{ StockMovement : transfer_destination
    Item ||--o{ ItemEvent : timeline
    User ||--o{ ItemEvent : authors
    Item ||--o{ LowStockEpisode : low_stock_history
    User o|--o{ LowStockEpisode : dismisses
    User ||--o{ ImportBatch : imports
    ImportBatch ||--o{ ImportRowResult : contains
```

The three Location-to-StockMovement edges are different nullable foreign keys on
the same movement table, not three different movement tables. Their combinations
are restricted by movement type. Verification is deliberately independent of User,
as in the existing Better Auth schema. Import entities are optional.

`||` means exactly one; `o|` means zero or one; `o{` means zero or many.
One staff user may have many assignments; each assignment links exactly one user
and one location. Together these rows represent a many-to-many relationship.

### Type conventions for new tables (proposal)

- UUID identifiers matching existing User UUIDs; defaults generated by Prisma.
- Time instants: `timestamptz(3)`; business timezone/week boundaries must be agreed.
- Item reorder thresholds: approved `numeric(18,3)`, never floating-point.
  Stock-movement quantity precision remains a separate implementation decision.
- Required fields are non-null unless explicitly marked nullable.
- No persisted Item quantity or Location balance. Read stock from movements.
- Existing auth text IDs/timestamp types stay unchanged; do not silently rewrite
  working Better Auth tables to match new naming/type preferences.

### Location — implemented

| Column | PostgreSQL type | Purpose / rule |
| --- | --- | --- |
| `id` | `uuid` PK | Stable location identifier |
| `name` | `text` | Display name, e.g. Main Warehouse; non-blank |
| `description` | `text`, nullable | Optional location details |
| `createdById` | `uuid` FK User | Manager who created it |
| `createdAt` | `timestamptz(3)` | Creation time |
| `updatedAt` | `timestamptz(3)` | Last metadata change |

Name uniqueness/case normalization needs approval. An address, code, or inactive
flag is optional, not an assignment requirement. Never delete a location referenced
by stock history. Do not confuse location creation metadata with stock balances.

### LocationAssignment — implemented

| Column | PostgreSQL type | Purpose / rule |
| --- | --- | --- |
| `userId` | `uuid` FK User | Assigned staff member |
| `locationId` | `uuid` FK Location | Assigned place |
| `assignedById` | `uuid` FK User | Manager making the assignment |
| `assignedAt` | `timestamptz(3)` | Assignment time |

Composite primary key `(userId, locationId)` prevents duplicate assignments. Add
an index starting with `locationId` for staff-at-location queries. Both user columns
reference User but serve different roles. Managers act everywhere and do not need
assignment rows. Assigned user must be STAFF; acting user must be active MANAGER,
checked server-side. A foreign key alone cannot enforce those role rules.

Removing an assignment can delete this link; the brief does not require immutable
assignment history. Do not delete the User/Location or historical movements when
unassigning someone.

#### Implemented constraints and migration

Migration `20261129000100_locations_and_assignments` was applied to the configured
PostgreSQL database. It adds only `location` and `location_assignment`; existing
auth tables/data were not reset or altered. Prisma Client was regenerated.

- Location ID: native UUID with Prisma UUID v7 default, not a SQL UUID default.
- Required creator FK, optional description, timestamptz(3) timestamps.
- Non-blank name CHECK is authored in migration SQL
  (`location_name_nonblank`); it rejects all-whitespace strings including tabs/
  newlines. Prisma's model syntax does not represent this CHECK; preserve it in
  future migrations and test it explicitly.
- Location names are **not unique**. No new uniqueness/case policy was assumed.
- Assignment composite PK is `(userId, locationId)`, with required staff,
  location, assigning-user references and time default for assignedAt.
- All four new FKs use ON DELETE RESTRICT / ON UPDATE CASCADE.
- Indexes cover location creator, assignment location, and assigning user. The
  assignment PK already covers lookups starting with userId.
- User relation names distinguish LocationCreator, AssignedStaff, and
  AssignmentManager. They are Prisma navigation fields, not extra SQL columns.
- Role checks (MANAGER creator/assigner, STAFF assignee), active status, and
  assignment permissions are **not enforced by these FKs**. They remain required
  server rules. Location creation/listing now checks active-manager status through
  the Server Action/data layer. Assignment mutation services now recheck an active
  manager and the STAFF assignee role inside a row-locking transaction. These
  application rules do not become database CHECK constraints.

Verification: the 30 existing tests pass; `pnpm test:db:locations` passes an
explicit live rollback-only constraint test covering many-to-many assignments,
duplicate PK, every new FK, non-blank name, restricted deletes, and unassignment
without user/location deletion. Synthetic rows were rolled back and their absence
checked. Prisma schema diff, lint, and production build/TypeScript passed.

The subsequent location-create/list UI required no migration. Zod trims names and
descriptions, bounds their lengths to 100/2,000 characters, and converts blank
description to null. createdById is taken from the current active-manager session.
The SQL non-blank CHECK remains a backstop. The rollback-only database test now
also verifies creation via the submission helper and reading persisted ordered
locations; real authenticated browser creation/refresh still needs manual checking.

Assignment management now uses the existing composite key and FKs, with no schema
change. The assign service takes assignedById from the session-backed manager ID,
rejects manager assignees, and catches duplicate PK errors. Unassign deletes only
the selected pair (including harmless repeat removal); it preserves users/locations.
The extended live rollback-only suite verified role enforcement and these mutation
paths. Browser assign/unassign/reload remains unverified by the agent.

### Category — implemented

| Column | PostgreSQL type | Purpose / rule |
| --- | --- | --- |
| `id` | `uuid` PK | Stable category identifier |
| `name` | `text` | Manager-maintained label, e.g. Electronics |
| `createdById` | `uuid` FK User | Creating manager |
| `createdAt` | `timestamptz(3)` | Creation time |
| `updatedAt` | `timestamptz(3)` | Last change |

The owner approved case-insensitive unique names. SQL expression index
`category_name_ci_key` on `lower(name)` enforces this on both insert and update
without changing display casing or requiring the citext extension. A SQL CHECK
rejects blank/all-whitespace names. Item stores categoryId instead of free text.
Referenced categories cannot be deleted. Optional category retirement/reassignment
behavior remains undecided.

### Item — implemented

| Column | PostgreSQL type | Purpose / rule |
| --- | --- | --- |
| `id` | `uuid` PK | Stable product identifier |
| `sku` | `text`, case-insensitive unique | Product code; SQL unique index on lower(sku) |
| `name` | `text` | Required product name |
| `description` | `text` | Required non-null description; empty string allowed |
| `unitOfMeasure` | `text` | Non-blank unit label; no conversion model |
| `reorderLevel` | `numeric(18,3)` | Required non-negative finite low-stock threshold; no implicit default |
| `categoryId` | `uuid` FK Category | Selected maintained category |
| `archivedAt` | `timestamptz(3)`, nullable | Null = active, non-null = archived |
| `createdById` | `uuid` FK User | Creating manager |
| `createdAt` | `timestamptz(3)` | Creation time |
| `updatedAt` | `timestamptz(3)` | Last catalogue change |

No `onHand` or `quantity` column. Keep SKU unique across archived and active items
to avoid reusing identifiers for historical products. Record create/edit/archive/
restore events atomically with Item changes. Units must not be changed after
movements without an explicit conversion/migration policy.

#### Implemented catalog migration and constraints

The owner explicitly approved category-name/SKU case-insensitive uniqueness and
non-negative Decimal(18,3) reorder levels. Migration
`20261130000100_categories_and_items` was applied and Prisma Client regenerated.

- UUID v7 IDs are Prisma client defaults; existing User foreign keys are native UUID.
- Category/Item creator and Item category FKs use DELETE RESTRICT / UPDATE CASCADE.
- Non-blank CHECKs cover category name and item SKU/name/unitOfMeasure.
- Reorder CHECK rejects negative values and PostgreSQL numeric NaN. The fixed
  precision also rejects out-of-range values. Future API validation must reject
  excess fractional digits before PostgreSQL can round them to scale 3.
- Description is non-null text with no default; callers provide it. Empty string
  is permitted, unlike name/SKU/unit fields. Item archive timestamp is nullable.
- SQL-only indexes `category_name_ci_key` and `item_sku_ci_key` enforce case-
  insensitive uniqueness across all rows, including archived items.
- These expression indexes are not representable as Prisma field `@unique`.
  Use ID for findUnique; SKU/category-name case-insensitive lookup needs findFirst
  or an appropriate SQL query. Preserve/review these indexes in future migrations:
  the normal Prisma diff does not fully describe SQL-only index/CHECK semantics.
- Current indexes also cover creators, item category, and archive status.
- SQL lower(...) does not trim input; future server validation must consistently
  trim names/SKUs. Display casing is preserved. No unapproved location-name change.
- No stored onHand/quantity, unit conversion, item timeline, movement, or low-stock
  tables were introduced. Category create/list/edit now uses active-manager
  checks and preserves creator identity; manager item lifecycle now writes
  immutable audit events in the same transaction through `changeItem`.

Verification passed: `pnpm test:db:catalog` (rollback-only uniqueness inserts/
updates, decimals/zero/negative/NaN/overflow, FKs/deletion restrictions, archive/
restore identity and reserved SKU); 51 existing tests; lint; build/TypeScript;
live Prisma schema diff. All synthetic users/categories/items rolled back and
absence was checked. These tests verify database foundation, not full feature/UI.

Category management subsequently added no schema changes. The manager-only
transaction service trims/validates names up to 100 characters and maps database
case-insensitive unique violations to field errors. Editing changes name only,
preserving category ID, original creator, and linked Item categoryId values.
The extended rollback-only catalog test verifies those service/persistence paths;
authenticated browser creation/editing and list refresh remain unverified.

### StockMovement — one immutable row per business operation

| Column | Candidate PostgreSQL type | Purpose / rule |
| --- | --- | --- |
| `id` | `uuid` PK | Stable movement identifier |
| `itemId` | `uuid` FK Item | Exactly one product |
| `kind` | enum | RECEIPT, ISSUE, TRANSFER, ADJUSTMENT |
| `quantity` | `numeric(18,3)` | Positive for receipt/issue/transfer; signed nonzero for adjustment |
| `locationId` | `uuid` FK Location, nullable | Receipt/issue/adjustment location |
| `sourceLocationId` | `uuid` FK Location, nullable | Transfer sending location |
| `destinationLocationId` | `uuid` FK Location, nullable | Transfer receiving location |
| `reason` | `text`, nullable | Required non-blank for adjustment |
| `recordedById` | `uuid` FK User | Actor from authenticated session |
| `recordedAt` | `timestamptz(3)` | Server recording time; ordering uses time plus ID |
| `requestId` | `uuid`, non-null, unique | Same actor/normalized payload replays; changed actor/payload conflicts |

Database CHECK constraints should enforce:

| Kind | Location columns | Quantity |
| --- | --- | --- |
| RECEIPT | Only `locationId` set | Greater than zero |
| ISSUE | Only `locationId` set | Greater than zero |
| TRANSFER | Only source/destination set; must differ | Greater than zero |
| ADJUSTMENT | Only `locationId` set; reason non-blank | Nonzero, positive or negative |

The operation timestamp is server-assigned; backdating is not required.
Do not add update/delete endpoints or cascade-delete these records. Protect
immutability using database permissions and/or UPDATE/DELETE rejection triggers;
application conventions alone are insufficient.

A transfer is **one movement row**, not two separately editable operations.
Derived queries apply `-quantity` at the source and `+quantity` at the destination.
No separate ledger-entry table is needed in this MVP design. If a later double-entry
model is chosen, enforce its paired-entry invariants before switching representations.

Owner-approved movement policy (implemented in service; migration applied): staff transfers require
assignment to both source and destination; active managers do not need assignment.
Issues and adjustments must leave the affected location balance at least zero,
including manager actions. Stock elsewhere cannot cover a local shortfall.
Transfers already require non-negative balances by the assignment. The service
serializes balance-changing operations on Item rows; table CHECK constraints alone
cannot validate aggregate ledger balances.

#### StockMovement implementation and constraints

`20261201000100_stock_ledger` creates MovementKind enum and table with the columns
above, native UUID IDs/references and server-default timestamptz(3) recordedAt.
The service overrides recordedAt after lock acquisition to avoid transaction-start
time ordering artifacts. Item/User/Location relationships are one-to-many, with
restrictive ON DELETE/UPDATE FKs for every reference.

Indexes cover `(itemId, recordedAt, id)`, `(itemId, locationId, kind)`,
`(itemId, sourceLocationId)`, `(itemId, destinationLocationId)` and each recorder/
location FK. requestId has a unique index. The finite-value and payload-shape
CHECKs reject NaN/Infinity, illegal signs/locations and blank adjustment reasons.
Triggers reject UPDATE/DELETE/TRUNCATE even for manager-authored rows.

Permissions, archived checks, input scale rejection, aggregate non-negativity and
idempotency-payload comparison live in the shared service. PostgreSQL numeric(18,3)
can round over-precision raw inputs, so validation must reject them before storage.
Direct privileged inserts can bypass service checks; no SQL insert-time aggregate
trigger was added. All future app/CSV writers must use the shared locking policy.
Read queries aggregate SQL numerics; service/display combine them with scaled
BigInt, without floating-point precision loss. No balance table/column was added.

The migration and concurrency/immutability checks passed in a uniquely created
test schema that was then removed. After subsequent explicit owner approval, the
app/public migration was applied and client regenerated. Read-only checks verified
the table, enabled triggers, CHECKs, restrictive FKs and unique request index;
schema diff is clean. Deployment and remaining browser verification are documented
in `docs/stock-ledger.md`.

### ItemEvent — implemented immutable item timeline and notes

| Column | PostgreSQL type | Purpose / rule |
| --- | --- | --- |
| `id` | `uuid` PK | Stable timeline entry |
| `itemId` | `uuid` FK Item | Relevant product |
| `kind` | enum | CREATED, FIELD_CHANGED, ARCHIVED, RESTORED, NOTE |
| `actorId` | `uuid` FK User | Person responsible |
| `fieldName` | `text`/enum, nullable | Changed field, e.g. reorderLevel |
| `oldValue` | `jsonb`, nullable | Typed prior value; optionally ID+label snapshot |
| `newValue` | `jsonb`, nullable | Typed replacement value or creation snapshot |
| `noteText` | `text`, nullable | Non-blank staff note for NOTE |
| `createdAt` | `timestamptz(3)` | Server event time |

Use one FIELD_CHANGED event per changed field, all in the same transaction as
the Item update. For reorder 10 -> 20, persist fieldName/reorderLevel and old/new
numeric values. Require proper field/value combinations by event kind.
All events, including notes, reject updates/deletes even by managers.
No `updatedAt` is needed because entries never change.

JSONB supports different value types without creating a separate table for each
editable field. Only the service may construct audit values; never trust a client
to tell us the previous value. Snapshotting a category's ID and display name is
deliberate historical denormalization, if approved; document the payload shape.

#### Implemented item-history contract

Migration `20261130000200_immutable_item_events` is applied; Prisma Client
regenerated. Native UUID item/actor references use DELETE RESTRICT and UPDATE
RESTRICT. Indexes cover `(itemId, createdAt, id)` and actorId.

- CREATED requires a JSON object newValue; oldValue/fieldName/noteText are SQL null.
- FIELD_CHANGED requires an allowed editable field and distinct non-SQL-null
  JSON old/new values. Decimal snapshots can use strings to avoid precision loss.
- ARCHIVED/RESTORED use fieldName archivedAt, JSON null for the active state,
  and a JSON string timestamp for the archived state. Prisma.JsonNull differs
  from Prisma.DbNull; see `docs/item-history.md`.
- NOTE requires non-blank noteText and null field/value fields.
- SQL CHECK enforces payload combinations; triggers reject UPDATE/DELETE/TRUNCATE
  for every row, including manager-authored entries. No updatedAt column.
- Normal Prisma diffs do not fully cover SQL-only CHECK/function/trigger semantics.
  Preserve those migration objects and run the explicit database suite.
- Live rollback-only tests passed valid/invalid shapes, immutability using both
  Prisma and raw SQL, FK retention, note protection, ordering, and trigger presence.
  All synthetic records rolled back.

Manager Item create/edit/archive/restore and timeline UI are now implemented.
`changeItem` derives actor/old values from server/database state and writes item
changes/events atomically. CREATED snapshots all six editable fields; changes
record one row per modified field. Decimal history uses canonical strings and
category history stores IDs only. Existing unaudited items are not backfilled.
No automatic database audit trigger covers arbitrary Item writes; future imports
and mutation routes must share this policy. Staff/manager note submission is now
implemented using the existing NOTE event shape, without a migration.

Note request identity uses the supplied validated event UUID: the service checks
kind/author/item/normalized text on replay and never updates an existing row.
Actor/time are server-derived, text is trimmed and limited to 2,000 characters,
archived notes are permitted, and location assignment is not required for notes.
Both detail views use the shared paginated timeline query and render plain text.

### LowStockEpisode — implemented, dismissal belongs to an episode

| Column | PostgreSQL type | Purpose / rule |
| --- | --- | --- |
| `id` | `uuid` PK | A distinct period of low stock |
| `itemId` | `uuid` FK Item | Product |
| `startedAt` | `timestamptz(3)`, default now | Entered low-stock state; service timestamps after locking |
| `resolvedAt` | `timestamptz(3)`, nullable | Recovered above reorder or archived |
| `dismissedAt` | `timestamptz(3)`, nullable | Manager dismissed this episode |
| `dismissedById` | `uuid` FK User, nullable | Dismissing manager |

SQL partial unique index on `itemId WHERE resolvedAt IS NULL` permits only one open
episode per item. CHECK requires dismissal timestamp/actor both set or both null.
Item and dismissing User references use restrictive delete/update FKs. Indexes cover
item/start/id, resolved/dismissed/start/id and dismissing actor.
Dismissal is shared across all users, as approved by the owner. Active staff may
view but not dismiss. Server services derive actor/time; SQL does not enforce roles
or timestamp ordering. No stock quantity is stored here.

Example for reorder level 10:

1. Stock 8: open episode A; show it.
2. Manager dismisses A: retain A, hide it from active alerts.
3. Stock 6: A remains dismissed; no new episode.
4. Stock 20: close A.
5. Stock 10: open episode B with no dismissal; show it.

Do not persist quantity in this table. Compute current quantity from movements.
Recompute lifecycle transactionally with stock changes, not only when someone
opens the alert page: otherwise a quick recovery-and-drop could be missed.
Owner approved active items only, immediate reorder-level reevaluation, archive
resolution and fresh low-stock episodes on restore. New zero-stock items are low
even at reorder 0. Implemented `syncLowStockEpisode` participates in Item/ledger
transactions under actor -> item locks; dismissed open episodes are retained.

Migration `20261201000200_low_stock_alerts` is applied after explicit approval.
Backfill initializes current active low items using exact global stock, holding
item/ledger table locks for consistency; no earlier crossings are invented.
Read-only verification found 13 low items/13 open visible episodes, no mismatches.
All seven migrations are applied and Prisma diff is clean; direct metadata checks
verified SQL-only protections. Isolated-schema tests covered lifecycle, concurrent
stale dismissals, persistence, constraints and atomic rollback. See
`docs/low-stock-alerts.md` for rollout/browser gates and administrative bypass limits.

### Optional ImportBatch / ImportRowResult

Synchronous CSV import can validate/process each row and return its report without
persisting any import tables. If import history/resume is approved, possible columns:

| Table | Possible columns |
| --- | --- |
| ImportBatch | `id uuid PK`, `kind enum(ITEMS, RECEIPTS)`, `submittedById uuid FK User`, `fileName text` (not raw content), `status enum`, `totalRows int`, `succeededRows int`, `failedRows int`, `startedAt timestamptz`, `finishedAt timestamptz nullable` |
| ImportRowResult | `batchId uuid FK ImportBatch`, `rowNumber int` (composite PK), `status enum`, `errorCode text nullable`, `errorMessage text nullable`, `itemId uuid FK Item nullable`, `movementId uuid FK StockMovement nullable`, `processedAt timestamptz` |

If these optional result references are adopted, add their Item/Movement foreign
keys as well. Do not persist passwords or unrestricted raw CSV rows. Counts must
match results; row numbering/header policy must be documented. A bad row rolls
back only its own operation; valid rows remain successful.

### How stock is calculated

For one item at location L:

```text
quantity(L) =
  SUM(receipts at L)
  - SUM(issues at L)
  + SUM(transfers into L)
  - SUM(transfers out of L)
  + SUM(signed adjustments at L)
```

Example: receive 100 at Warehouse, issue 20 there, transfer 30 to Shop:
Warehouse = 50, Shop = 30, global stock = 80. Transfer changes location totals but
not global stock. Correction: append a signed adjustment with reason; never
overwrite a balance or historical movement.

Use a query/view/CTE producing item/location contributions from StockMovement.
A plain SQL view stores the query, not editable quantities. Use the same derived
stock definition for item lists, alerts, dashboard, and CSV export.

### Transaction boundaries and concurrency

- Create/update Item and append required ItemEvents in one transaction.
- Recording a movement: authenticate, check current role/assignments/archive state,
  acquire a stable **per-item transaction lock**, derive relevant balances,
  reject illegal movement, insert movement, and update alert episode together.
- A per-item lock is a proposed simple baseline: all changes for an item serialize,
  even at different locations. This also protects global threshold transitions.
  Locking strategy must coordinate every write path, including CSV.
- A transfer requires source sufficiency and no negative resulting balances.
  Issue/adjustment negative-stock policy is not specified and needs approval.
- Coordinate concurrent archive/reorder/assignment changes too. Decide row locks
  or a consistent service lock order so permissions/state cannot race checks.
- Use unique constraints and conflict handling for duplicate SKUs/assignments.
  Locks complement constraints, not replace them.
- No entire-file transaction for CSV: each valid row must survive invalid rows.
- Managers cannot override ledger/timeline immutability. Use non-owner runtime
  database privileges; migration access is a separate privileged responsibility.

### Database constraints versus server rules

| PostgreSQL responsibility | Server responsibility |
| --- | --- |
| PK/FK and unique SKU/email/assignment keys | Session identity and active-account checks |
| Enum values, non-null columns | Manager/staff permissions and assigned endpoints |
| Non-negative reorder and movement shape/reason CHECKs | Meaningful normalized names, units, SKU policy |
| Restrictive history FKs, append-only protection | Build old/new audit values from current database state |
| One open low-stock episode per item | Apply episode lifecycle inside movement/reorder transactions |
| Atomic commit and selected lock/isolation mechanisms | Read/validate derived balances while holding agreed locks |

Cross-row balances and user-role relationships are not ordinary row CHECK
constraints. Do not claim ACID alone prevents overselling; write paths must use
the agreed isolation/locking and validation strategy.

### Reporting, indexes, and 100x-data risks

- No Dashboard or CurrentStock table was added. Dashboard metrics are derived from
  Item/Category/Location and StockMovement; a one-row transfer counts once as
  activity and nets to zero globally.
- Index Item category/archive fields, unique SKU, assignments by location,
  StockMovement `(itemId, recordedAt, id)`, location references, and reporting time/
  kind according to measured queries. ItemEvent `(itemId, createdAt, id)` supports
  ordered timeline pagination; index open episodes for alerts.
- Name/SKU substring search may need trigram indexes after measuring. B-tree SKU
  indexes do not automatically accelerate every substring query.
- Server-side sorting/filtering/pagination and total match counts must use derived
  quantities across the full matching data set, not only a fetched page.
- At 100x data, ledger aggregations for sorting/reorder filters/dashboard and deep
  offset pagination likely become expensive first. Plan query optimization and
  indexed predicates; do not introduce persisted on-hand totals against the brief.
- Never add mixed-unit quantities (e.g. kg + pieces) into a misleading single total.
  Dashboard category/location stock and receipt/issue charts are grouped by exact
  unit label; no implicit conversion is implemented.

### Decisions requiring owner review before implementation

1. Stock-movement quantity precision and validated unit vocabulary.
2. Location-name uniqueness (currently non-unique); trim/canonical input policies.
3. Staff transfer access: both endpoints assigned is recommended, not yet approved.
4. Whether issues/negative adjustments may take stock below zero.
5. Location-filtered reorder semantics; global alerts always use all locations.
6. Shared versus per-manager alert dismissal; initial stock/reorder/archive effects.
7. Category/location retirement and unit-change history. Business timezone and week
   boundary are resolved for the dashboard: Asia/Kolkata, Monday starts.
8. Whether persisted import history/idempotency controls are in this release.

The table list and fields above are candidate design choices, not authorization to
implement all features at once. Review each vertical slice and migration first.

## User — Prisma 7 schema

Defined in `prisma/schema.prisma`, using Prisma 7 and Better Auth.
Migration `20261128000100_better_auth` was applied to the configured PostgreSQL
database. Before applying it, read-only inspection found only `_prisma_migrations`
and no application tables. The already-applied empty `0_init` was preserved.

### Current model

Prisma 7 syntax replaces the former Prisma 8 contract:

```prisma
enum Role {
  MANAGER
  STAFF
}

model User {
  id           String   @id @default(uuid(7)) @db.Uuid
  name         String
  email        String   @unique
  role         Role     @default(STAFF)
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now()) @db.Timestamptz(3)
  updatedAt    DateTime @default(now()) @updatedAt @db.Timestamptz(3)
  emailVerified Boolean @default(false)
  image         String?
  sessions      Session[]
  accounts      Account[]

  @@map("user")
}
```

| Column | PostgreSQL type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key; Prisma defaults to UUID v7, Better Auth explicitly generates UUIDs | Permanent actor identifier |
| `name` | `text` | Required | Display name |
| `email` | `text` | Required, unique | Login identifier |
| `role` | Enum `Role` | Required, default `STAFF`; allowed `MANAGER`, `STAFF` | Authorization role |
| `isActive` | `boolean` | Required, default `true` | Allows disabling access without deleting the user |
| `createdAt` | `timestamptz(3)` | Required, database default current time | Creation time |
| `updatedAt` | `timestamptz(3)` | Required, database default current time; Prisma updates on mutation | Last account change |
| `emailVerified` | `boolean` | Required, default `false` | Email verification status |
| `image` | `text` | Nullable | Optional profile image URL |

### Guarantees and application responsibilities

- PostgreSQL enforces primary-key uniqueness, exact
  email uniqueness, required fields, enum values, and database defaults.
- `@default(uuid(7))` and `@updatedAt` are Prisma-managed behavior,
  not database triggers. Raw SQL inserts must supply an ID and raw SQL updates
  must maintain `updatedAt`.
- The future account service must trim/lowercase emails consistently for creation
  and login. The current unique constraint alone is case-sensitive; canonical
  email storage is not yet enforced by application code or a database check.
- Validate non-blank names and valid emails; hash passwords with a maintained
  password-hashing solution and never expose hashes to clients.
- Better Auth stores credential password hashes in `Account.password`. The
  redundant required `User.passwordHash` was removed before creating tables;
  otherwise Better Auth sign-up would not supply that required value.
- `advanced.database.generateId: "uuid"` aligns Better Auth's generated IDs with
  the native UUID user key. Session and account `userId` columns use `@db.Uuid`.
- Schema migration is verified; end-to-end sign-up/login is not yet verified.
- Defaulting to `STAFF` avoids granting manager rights by omission. Server-side
  role assignment must still reject unauthorized privilege changes.
- Future login and authenticated-request checks must reject inactive accounts,
  including existing sessions. The boolean alone does not implement that behavior.

### Relationships and retention

User-to-Session and User-to-Account are one-to-many. Both auth relationships use
cascade deletion, as generated by Better Auth; these are credentials/sessions,
not inventory history. Verification is independent. Planned relationships are
a many-to-many assignment to locations through an explicit join model, and
one-to-many stock movements and timeline entries. Add restrictive deletion rules
for inventory history when those models are designed. Prefer deactivation over
deleting recorded actors.

## Better Auth tables

All fields are required unless marked nullable. IDs are supplied by Better Auth;
`@updatedAt` is maintained by Prisma, not a database update trigger. Date/time
fields below use the generated Better Auth schema's `timestamp(3)` without timezone,
whereas User timestamps explicitly use `timestamptz(3)`.

### Session (`session`)

| Column | PostgreSQL type | Constraint/default |
| --- | --- | --- |
| `id` | `text` | Primary key; Prisma client UUID v7 default |
| `expiresAt` | `timestamp(3)` | Required |
| `token` | `text` | Unique |
| `createdAt` | `timestamp(3)` | Current time default |
| `updatedAt` | `timestamp(3)` | Prisma `@updatedAt` |
| `ipAddress` | `text` | Nullable |
| `userAgent` | `text` | Nullable |
| `userId` | `uuid` | Indexed foreign key to user; cascade delete/update |

### Account (`account`)

| Column | PostgreSQL type | Constraint/default |
| --- | --- | --- |
| `id` | `text` | Primary key; Prisma client UUID v7 default |
| `accountId` | `text` | Provider account identifier |
| `providerId` | `text` | Authentication provider |
| `userId` | `uuid` | Indexed foreign key to user; cascade delete/update |
| `accessToken`, `refreshToken`, `idToken` | `text` each | Nullable |
| `accessTokenExpiresAt`, `refreshTokenExpiresAt` | `timestamp(3)` each | Nullable |
| `scope` | `text` | Nullable |
| `password` | `text` | Nullable; Better Auth password hash for credential accounts |
| `createdAt` | `timestamp(3)` | Current time default |
| `updatedAt` | `timestamp(3)` | Prisma `@updatedAt` |

### Verification (`verification`)

| Column | PostgreSQL type | Constraint/default |
| --- | --- | --- |
| `id` | `text` | Primary key; Prisma client UUID v7 default |
| `identifier` | `text` | Indexed |
| `value` | `text` | Verification data; treat as sensitive |
| `expiresAt` | `timestamp(3)` | Required |
| `createdAt` | `timestamp(3)` | Current time default |
| `updatedAt` | `timestamp(3)` | Current time default, Prisma `@updatedAt` |

No additional account-provider uniqueness or expiration indexes were added beyond
the owner's generated schema. Evaluate cleanup/query indexes after measuring
authentication workloads; never expose tokens or password hashes in application
responses or logs.

### Denormalization and scale

Unlike the former Prisma 8 contract's text/check representation, Prisma 7 models
`Role` as a native PostgreSQL enum.

No deliberate denormalization in this model. Primary-key and unique-email indexes
cover identifier/email lookup; do not add a duplicate email index. At 100x data,
unpaginated staff listings and future unindexed actor/assignment joins would be
the first likely query issues. Measure before adding role/status indexes.

## Provisioning invariants

No schema migration was required for manager-controlled account creation.
`POST /api/staff` creates a User with STAFF/active defaults and its credential
Account together inside a transaction. The first-manager script explicitly uses
the trusted MANAGER default and rejects any existing manager or matching email.
No existing users are promoted or overwritten.

Email conflicts are checked case-insensitively and serialized with an advisory
lock on canonical email; PostgreSQL still enforces exact unique email. Bootstrap
uses an additional global transaction lock for first-manager creation. Better Auth
hashes the password and writes Account.password. These application/transaction
rules are not new database constraints; live concurrency behavior remains untested.

### Auth ID-default correction

The first real bootstrap attempt exposed a Prisma adapter assumption not covered
by memory tests: in the configured UUID mode, the adapter omitted Account.id and
Prisma rejected the credential insert because its schema had no default.
Session and Verification had the same risk. All three now use
`String @id @default(uuid(7))`; User retains its native UUID annotation.

These are Prisma client defaults, not PostgreSQL defaults. Regenerated the client;
the live database/schema diff has no differences, so no migration was needed.
A rollback-only PostgreSQL diagnostic verified manager/staff user+credential
creation, password sign-in/session creation, and Verification ID generation.
Synthetic records were deliberately rolled back and absence checked afterward.
Concurrent creation and a committed real-manager/bootstrap flow remain untested.
