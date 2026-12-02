# Architecture

## Shared workspace presentation

Supporting flows share AlertCard, CsvUploadField, ImportResults and LoginLayout
presentation. ImportResults accepts only returned form state; it neither uploads
files nor writes data. Client import forms retain their existing actions and
receipt-session identity. Alert quantities/episodes remain server-read and
dismissals remain manager-guarded. LoginLayout renders around the existing
session-aware login content; it does not implement authentication.

Manager routes share server-rendered `ManagementWorkspace` and
`ManagementColumns` presentation, `ManagerItemList`/`LocationList`, plus the
existing PaginationNav. Client forms retain their Server Actions and typed
returned state. A shared ManagementError renders retry feedback. These components
do not fetch, authorize or mutate records; existing guarded reads/services remain
authoritative. Staff provisioning is now laid out within the shared workspace.

Assignment paging now uses `lib/assignments/read-assignments.ts` to batch users
(staff and assigning managers) and locations sequentially within the same
repeatable-read transaction. This replaces Prisma multi-relation loading that
reproduced a pg query-overlap warning. Page size/order and the returned view
contract remain unchanged; write/authorization services are unaffected.

Stock presentation is decomposed into server-rendered StockTable, ItemStatus,
LocationBalances, MovementHistory and shared PaginationNav components. These
consume existing guarded reads; they do not fetch a full catalogue or mutate
inventory. MovementForm retains the existing client/action boundary. Scoped
low-stock display compares exact scaled BigInt values; alert state remains
separate and global. Audit history shares the styled timeline across stock and
manager detail pages.

The root layout passes server-rendered route children through the guarded
`InventoryNav` server component. It resolves the active identity and alert count,
then renders a client `WorkspaceShell` for active-route highlighting, desktop
navigation and a native modal mobile drawer. Anonymous routes receive no shell.
Only display identity and count cross this boundary; database access stays server
side. Pages retain their own guards and main landmarks. Sidebar visibility is not
authorization. See `docs/ui-refresh.md` for the phased presentation work.

## CSV import and export — requirement 7

```text
Manager -> /manager/items/import -> Server Action
  -> active-manager check -> CSV parse/limit
  -> per row: itemSchema -> changeItem (lock, unique SKU, CREATED event)
  -> per-row results (created/failed), earlier rows kept

Active user -> /stock/import -> Server Action
  -> active-user check -> CSV parse/limit
  -> per row: resolve SKU/location -> movementSchema -> recordMovement
     (actor + item locks, assignment/archive/balance rules, replay key)
  -> per-row results (recorded/replayed/failed)

Active user -> /stock -> Download stock CSV
  -> GET /stock/export
  -> requireActiveUser (anonymous -> /login)
  -> one repeatable-read PostgreSQL transaction
  -> item × location pairs + ledger contribution totals
  -> exact normalized decimal strings
  -> quoted/formula-safe CSV response (attachment, no-store)
```

The two imports are deliberately row-at-a-time. A failed row reports its CSV row
number and reason without undoing earlier rows; each row is still atomic through
the existing item or movement service. Item import never updates or restores an
existing SKU. Receipt import resolves duplicate location names with `location_id`
and uses a page-session-derived request key so retrying the same form replays.

The export is a full current position: every item, every location, archived items,
and zero balances. Item/location UUIDs disambiguate duplicate location names. It
is intentionally unfiltered; discovery filters affect only the on-screen table.
No schema, stored balance or dependency was added.

`lib/csv/parse.ts` and `lib/csv/upload.ts` own parsing and limits;
`lib/items/import.ts`, `lib/stock/import-receipts.ts` and `lib/stock/export.ts`
own the domain work. Text cells are quoted, embedded quotes are doubled, and
spreadsheet formula starts are neutralized on export. See `docs/csv.md` for the
contracts, verification and pending authenticated browser checks.

## Inventory dashboard — requirement 8

```text
Active user -> / (Suspense)
  -> requireActiveUser -> captured clock
  -> one repeatable-read PostgreSQL transaction
  -> window query (Asia/Kolkata day/Monday boundaries + eight week slots)
  -> sequential headline / category / location / weekly queries
  -> exact decimal strings + bounded SVG coordinates
  -> shared cards, unit-separated tables and server-rendered charts
```

The existing home page remains the dashboard, so identity, logout, stock navigation
and manager tools are preserved. Anonymous requests still stream to `/login`; the
dashboard query runs only after the active-user guard. The report uses one captured
clock and one snapshot. Queries run sequentially because an interactive Prisma
transaction holds one pg connection.

Headline counts use active items for catalogue/low-stock totals and all ledger rows
for today/week activity. "Distinct items" is `COUNT(DISTINCT itemId)`; a one-row
transfer contributes one operation. Windows are lower-inclusive and report-time
exclusive, so future rows are excluded. Low stock includes dismissed episodes
because it is a true quantity calculation, not a visible-alert count.

Current category/location stock is derived from active items and all committed
ledger rows in the snapshot. Transfers net to zero globally and move quantity
between locations; adjustments are signed. Category and location rows retain exact
unit labels and never add incompatible units. Empty/zero reference groups are
labelled honestly. Charts include receipt/issue quantities only and show the current
week plus seven previous Monday-based weeks, zero-filled per unit.

No dashboard/current-stock table, materialized balance or schema migration was
added. See `docs/dashboard.md` for approved rules, test evidence and pending
authenticated browser/performance checks. Requirement 7 is implemented across item
import, bulk receipt import and stock export; authenticated browser uploads and
downloads remain pending.

## Persistent global low-stock alerts

```text
Item create/reorder/archive/restore OR record stock movement
  -> actor -> item lock in READ COMMITTED mutation transaction
  -> item/audit or movement write
  -> exact global stock -> synchronize open episode -> commit all / rollback all

Active user -> /alerts + root navigation
  -> read-only visible episode count/page (open, undismissed, active item)
  -> batched exact global quantities for displayed items (repeatable read)

Manager dismissal Server Action -> fresh role/status check -> actor/item lock
  -> expected episode UUID -> stale/repeat check -> shared dismissal
  -> root layout + alerts revalidation
```

LowStockEpisode persists threshold periods and dismissal across requests/restarts,
not mutable stock. Partial unique index permits one unresolved episode per item.
Reads never generate episodes, so a dismissed-low item stays hidden. Recovery
closes its episode at write time; subsequent low stock opens a new one even when
no alert page was visited in between. Reorder crossings are immediate; archive
resolves and restore reevaluates. All thresholds use global totals, unlike the
catalogue's approved location-scoped filter.

Migration `20261201000200_low_stock_alerts` was tested in isolated schemas, then
applied to the configured database after explicit approval. It initializes current
low items once without modifying inventory. Initially verified 13 matching episodes.
Shared root nav is under Suspense and hides private counts from guests; query
failure shows Unavailable instead of zero. See `docs/low-stock-alerts.md` for tests,
pending browser/production-code rollout and direct-SQL limits.

## Manual add-only demo catalogue

`pnpm seed:demo` runs lib/demo fixtures/orchestration through the existing guarded
category/item services. Existing case-insensitive names/SKUs are skipped; no update
or deletion path is provided. Item creation still writes CREATED history atomically.
One active manager is required, or an explicit DEMO_MANAGER_ID when ambiguous.
This is a manual operator action, not a public API or install/build/deploy hook.
The owner approved and retained 4 categories/12 demo items; their stock starts at
zero with no movements. See `docs/demo-catalog.md` for rerun behavior and limits.

## Shared server-side item discovery

```text
Active user -> /stock?query-and-filter-values
  -> auth -> Zod -> repeatable-read transaction
  -> minimal category/location choices -> validate selected references
  -> PostgreSQL candidates + ledger contribution sums + left join zeros
  -> low-stock filter -> count -> allowlisted sort + bounded page
  -> exact numeric strings -> server-rendered table + stateful GET form
```

Location selection scopes on-hand, numeric stock sorting and <= reorder checks
to that location; no selection means global stock. Zero/never-stocked items remain
visible. This approved interpretation is a stock scope, not an item/location
assignment filter. All active users may read it; stock write permissions remain
unchanged. Category/location choices are reference data, not a downloaded catalogue.

SQL values are bound, literal LIKE characters escaped, and sort expressions fixed.
Name sorting uses LOWER(name) with ID tie-breaker; numeric sorting uses numeric
columns before projection to text. Count and rows reuse one CTE builder/snapshot.
Sequential queries avoid pg's single-connection overlap warning. Pagination URLs
preserve all filters and applying filters resets page. Existing archived=true URLs
still work. See `docs/item-discovery.md` for tests and scaling/browser limits.

## Staff/manager notes in the shared item timeline

Both `/stock/[id]` (active users) and `/manager/items/[id]` (managers) render the
same ItemTimeline and ItemNoteForm. The existing NOTE ItemEvent is the only note
storage; no editable standalone note table or new migration is needed.

```text
Note form -> Server Action -> current session + shared Zod
  -> addItemNote transaction: actor lock/status/role -> request replay check
     -> item lock/existence -> insert NOTE with server actor/time -> commit
  -> revalidate stock and manager item pages -> shared paginated timeline
```

Event UUID is the durable submission key, checked against kind/author/item/text.
Only successful submissions rotate it; known conflict retries are bounded.
Notes are plain text, 1–2,000 characters, permitted on active/archived items without
location assignment because they do not change stock. Existing database triggers
reject rewrites/deletion, including manager actions. Read queries reuse the guarded
transaction and sequential query pattern. Stock movement and audit history have
independent pagination parameters. See `docs/item-history.md` for tests/browser gaps.

## Append-only stock ledger — implemented and migrated

```text
Active user -> /stock -> /stock/[id]
  -> repeatable-read positions + paged history + permitted location picker
  -> shadcn next/form/useActionState -> recordMovementAction
  -> current session -> Zod -> shared recordMovement service
     -> READ COMMITTED transaction
     -> lock actor, recheck status/role, check requestId replay
     -> lock item, check replay/archive, locations and assignments
     -> grouped SQL ledger sums -> exact scaled integer balance validation
     -> insert one permanent movement -> commit
  -> rotate request key on success, revalidate stock/detail
```

Staff require assignment at both transfer endpoints; managers act anywhere.
Negative resulting local stock is rejected for issues/adjustments/transfers.
Actor locks stabilize status and assignment changes, which use the same user
lock. Item locks serialize all movement writers with item archive/edit operations.
READ COMMITTED balance queries run after lock acquisition and see the latest
committed movement. Transactions for different items may proceed concurrently,
although same-actor writes serialize on the user lock.

One transfer row encodes both location effects. On-hand quantities are never
stored. Three grouped numeric sums (local, outgoing, incoming) feed both validation
and display; queries are awaited sequentially on the transaction's single pg
connection, avoiding deprecated overlapping client.query calls. Scaled BigInt
arithmetic preserves fractions even for large totals.
Unique request IDs prevent duplicates; bounded retries handle only rolled-back
P2034/P2002 conflicts. Database triggers forbid UPDATE/DELETE/TRUNCATE.

Migration `20261201000100_stock_ledger` was tested in isolated schemas, then applied
to the app/public database after explicit owner approval. Read-only metadata checks
verified CHECKs/FKs/unique index/enabled triggers; schema diff is clean.
Real concurrency tests passed; the owner reports stock workflows verified with
both roles. Assistant-run authenticated browser checks/deployment remain pending.
See `docs/stock-ledger.md` for the
deployment gate, administrative/direct-insert limits, and excluded features.

## Manager item lifecycle and atomic history

```text
Home -> /manager/items -> status-filtered page + category picker
  -> /manager/items/[id] -> edit/lifecycle forms + paginated audit timeline
  -> Server Action -> current session + shared Zod -> changeItem
     -> transaction: lock/recheck active manager -> validate category
     -> create Item + CREATED snapshot
        or lock Item -> compare/update fields + FIELD_CHANGED rows
        or update archivedAt + ARCHIVED/RESTORED event
     -> commit all / rollback all -> revalidate list and detail
```

All previous values are read from the locked row, not submitted by the browser.
No-op edits/lifecycle retries do not create events. Exact decimals are normalized
strings; category history stores IDs. Archive preserves history and global SKU
uniqueness. Writes serialize per item, but stale forms are last-write-wins.
Manager-only queries use repeatable-read paged counts/rows. Timeline ordering is
`createdAt, id`; service timestamps are generated after acquiring item locks.
Actor labels are current user names. No Item SQL auto-audit trigger exists, so
future write paths must reuse the policy. See `docs/items.md` for tests and limits.

## Immutable item-history database foundation

`ItemEvent` links Item and actor User, with kind/timestamp and old/new JSONB values
or note text. `20261130000200_immutable_item_events` enforces event payload shapes
and blocks UPDATE/DELETE/TRUNCATE with database triggers. Restrictive FKs prevent
history disappearing through item/user deletion or ID cascades. Application manager
roles have no exception; database owners/migration access can still alter schema.

No auto-audit trigger was added to Item. The manager item service now constructs
trusted creation/field/archive/restore events inside the same transaction as the
Item mutation. Notes now insert events rather than editable standalone notes.
Ordered reads use `(itemId, createdAt, id)`. Staff/manager note submission is implemented.
The explicit history DB test verifies SQL-only protections, not just Prisma model
shape; see `docs/item-history.md`.

## Manager category management

```text
Manager home -> /manager/categories (Suspense)
  -> guarded repeatable-read count + ordered page of 20
  -> shared shadcn create/edit forms + useActionState
  -> fixed create/edit Server Actions -> current actor + Zod
  -> changeCategory transaction -> manager row lock + current permission check
     -> create: name + session-derived createdById
     -> edit: name only, preserving ID/creator/item references
  -> safe form state + revalidatePath
```

Case-insensitive conflicts come from the existing SQL unique index and become
name-field errors. No self-HTTP requests or new schema migration are needed.
Generic pagination is now `lib/pagination.ts` with compatibility aliases for old
location callers. Categories/locations/assignments retain existing behavior.
See `docs/categories.md` for verified tests and browser/concurrency limits.

## Catalog database foundation

Category and Item are implemented in PostgreSQL/Prisma through
`20261130000100_categories_and_items`. Each references its creating User, and
Item references Category with restrictive deletion. SQL lower-expression unique
indexes enforce case-insensitive category-name/SKU uniqueness without extensions.
They and value CHECKs must be preserved in migration SQL, since Prisma model
syntax/diff does not fully express them.

Item stores description, non-blank unit label, Decimal(18,3) non-negative reorder
threshold, and nullable archivedAt—not an editable stock balance. No conversion
system was added. Category management, ItemEvent, and manager item lifecycle with
atomic audit-writing are implemented. Arbitrary direct Item SQL/Prisma writes
outside the service do not auto-audit; future writers must use the shared policy.
`pnpm test:db:catalog` explicitly verifies constraints using synthetic records
inside a transaction that is deliberately rolled back.

Answer each of these, in your own words, once the system has taken real shape.

- What are the moving pieces, and how do they talk to each other?
- Where does each piece run?
- What is the request path for one representative user action, end to end?
- What did you decide *not* to build, and why?

## Authentication slice

```text
Browser /login (LoginForm, next/form + useActionState)
  -> Next.js login Server Action -> shared Zod validation
  -> Better Auth server API + nextCookies plugin
  -> Prisma adapter -> PostgreSQL user/account/session tables
  -> HTTP-only session cookie
  -> full navigation to /
  -> Server Component -> getActiveUser -> Better Auth session + current User read
  -> minimal name/email/role returned to protected page
```

Next.js runs server-rendered pages, the login Server Action, and auth route handlers. Only the login
form/logout button and Better Auth browser client run in the browser. Prisma and
the server auth/session modules are marked server-only. In development, reuse the
Prisma client across hot reloads to avoid extra connection pools.

Better Auth rejects session creation for inactive users through a database hook.
Protected server reads independently query current active status. Role and active
status are server-owned additional fields, not accepted from registration input.
No inventory role authorization is implemented yet.

The login action returns only email, errors, and success status; it never returns
passwords or session tokens. Better Auth's `nextCookies` plugin sets the browser
session cookie from server API calls. The UI follows the shadcn Next.js forms guide
with FieldGroup, FieldError, Spinner, and a Card footer submit button.

Logout posts to Better Auth's sign-out endpoint and navigates only after success;
the server revokes the session. Navigation replaces the current page and starts a
fresh request rather than reusing cached authenticated route state. Request-bound
session reads are inside Suspense boundaries for Next.js Cache Components.

No custom password hashing, localStorage tokens, public registration UI, account
provisioning, or inventory dashboard was added. Public sign-up is disabled.
`docs/authentication.md` lists acceptance checks and verification limitations.
Deployment remains planned, not verified by the successful local production build.

## Account provisioning

`POST /api/staff` checks same-origin JSON, authenticates with the public Better Auth
instance, then reloads role/status from Prisma. Only active managers reach account
creation. Shared Zod validation accepts name/email/password and rejects unknown
fields. The endpoint always chooses STAFF; it returns an explicit safe user subset.

An internal, unmounted Better Auth instance creates credentials inside a Prisma
transaction with signup permitted but auto-login disabled. It never forwards
Set-Cookie, so the manager is not switched into the staff account. Advisory locks
serialize same-email creation. The public auth instance still disables signup.

The manual bootstrap uses the same transaction service with a fixed MANAGER role,
a global first-manager lock, and guards against any existing manager/account.
It reads private environment variables and is never executed by deployment/build.
No schema change is needed. Verification/limits and usage are documented in
`docs/account-provisioning.md`; live database creation has not been tested.

## Manager staff-creation UI

```text
Manager home -> /staff/new
  -> server session/current-role check (inside Suspense)
  -> shadcn CreateStaffForm + useActionState
  -> createStaffAction (Server Action)
  -> submitCreateStaff: current actor lookup + shared permission policy + Zod
  -> provisionAccount(prisma, input, "STAFF")
  -> safe name/email confirmation (no credentials or cookies)
```

The page and action both check permissions. The JSON endpoint reuses the same
permission policy and active-user lookup, while preserving its Origin/JSON
requirements. The action calls the existing service directly rather than fetching
its own HTTP endpoint. `getActiveUser` accepts optional request headers for route
reuse and always reloads current active status and role.

Initial name/email are retained on errors; passwords are never placed in returned
state and are cleared by the action-form reset. No database/schema change.
Authenticated UI/live action integration is still pending; isolated auth workflow
and anonymous production-page redirect checks passed.

## Location and assignment database foundation

`Location` and `LocationAssignment` are implemented in Prisma/PostgreSQL via
`20261129000100_locations_and_assignments`. User has separate named relations for
created locations, assigned staff links, and assignments made as a manager.
Assignments use a composite key and restrictive foreign keys; unassigning removes
only the link. Location names reject blank values but are not unique.

This is a schema-only slice. No location/assignment API, UI, or role/assignment
authorization is implemented yet. The next operations must derive creator/assigner
from the active manager session and validate assignee role server-side.
`pnpm test:db:locations` is an explicit rollback-only database test, separate from
the default in-memory/application test suite.

## Manager location creation and listing

```text
Manager home -> /manager/locations (Suspense)
  -> getManagerLocations -> requireManagerUser
  -> PostgreSQL repeatable-read count + ordered page of 20
  -> shadcn location list + CreateLocationForm
  -> createLocationAction -> submitCreateLocation
  -> fresh active-user/manager check -> Zod -> Prisma location.create
  -> revalidatePath + safe success state
```

Manager-only management routes use the `/manager` namespace without moving the
existing staff page. `lib/authorization.ts` owns the shared active-manager policy;
the account permission module keeps its old exports as aliases. Location data
reads have a server guard even if later called outside the current page.

The database creator column comes only from the current session-backed user
lookup. The form supplies name/description, not actor identity. Location list count
and page rows share a repeatable-read snapshot; sorting is stable and newest first.
Optional descriptions persist as null; names remain non-unique. No new tables or
schema changes. Assignment management is still unimplemented.

Tests and anonymous production HTTP checks passed; authenticated browser creation/
automatic refresh remains a documented verification gap in `docs/locations.md`.

## Staff/location assignment management

```text
Manager home -> /manager/assignments (Suspense)
  -> guarded repeatable-read list/options query
  -> shadcn staff/location form + per-row Unassign forms
  -> fixed assign/unassign Server Actions
  -> fresh actor lookup + UUID validation
  -> changeAssignment transaction
     -> ordered user-row locks + current active-manager check
     -> assign: verify STAFF + location -> insert composite pair
     -> unassign: delete only composite pair, no-op if absent
  -> safe feedback + revalidatePath
```

No schema changes or generic public assignment API were needed. The existing
composite PK protects duplicates; application errors translate violations into
useful messages. Assigners are session-derived. Manager choices are excluded from
the picker and rejected again in the transaction, so hidden/tampered form values
cannot bypass policy. Inactive staff remain inactive after assignment.

List rows are paged; minimal-field picker options are currently unpaginated, a
documented small-scope trade-off. Removing a promoted user's legacy link is allowed
because it removes rather than grants responsibility. Stock-movement permission
checks and transfer policy remain future work. See `docs/location-assignments.md`.
