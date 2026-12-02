# Inventory & Stock Control — Agent Guide

## Purpose and scope

Build Assignment 02: a reliable inventory application for a small distributor
operating across multiple locations. Staff record incoming, outgoing, and
transferred stock; managers maintain the catalogue, manage assignments, and
monitor replenishment needs.

This is an inventory project, not a video editor. The unrelated video-editor
playbook in the parent directory does not describe this application's product
scope. Do not introduce video-editor features, infrastructure, or documentation.

`README.md` contains the original assignment and is the source of truth for its
requirements. This guide summarizes it and adds development guardrails. Read
`README.md`, the relevant files in `docs/`, and existing code before making
changes. Preserve the assignment text.

## Confirmed stack and current baseline

- Next.js for both client-facing UI and server-side application logic.
- PostgreSQL for persistence, chosen for ACID transaction guarantees.
- Planned deployment: Vercel free tier for the Next.js application, with a
  separately hosted free-tier PostgreSQL database.
- Existing scaffold: Next.js 16.4.6, React 19.3.0, TypeScript 5, Tailwind CSS 4,
  ESLint 9, and the App Router under `app/`.
- Package manager: pnpm, pinned by `package.json`. Preserve `pnpm-lock.yaml`;
  do not introduce npm or Yarn lockfiles.
- `pnpm build` generates Prisma Client using `prisma7.config.ts` before Next.js
  compilation. Generated files are git-ignored; never assume a fresh checkout has
  them. Build does not apply migrations or seed data.
- UI: use the existing shadcn/ui `base-nova` setup (`components.json`) and
  `components/ui` primitives. Prefer shared Button/Input/Label/Card over custom
  equivalents. Logout behavior lives in `app/logout-form.tsx`.
- Validation: use Zod schemas under `lib/validations` and infer TypeScript input
  types from them. Reuse schemas on client and server where applicable; browser
  validation never replaces server validation. Preserve passwords verbatim.
- Forms: follow https://ui.shadcn.com/docs/forms/next with `next/form`,
  `useActionState`, typed returned state, and shadcn Field/FieldError/Spinner.
  Login uses a Server Action and Better Auth `nextCookies`; never return passwords
  or session tokens in action state.
- Prisma 8 was replaced by the owner's Prisma 7 setup (`prisma`,
  `@prisma/client`, and `@prisma/adapter-pg`). The active schema is
  `prisma/schema.prisma`; configuration is currently named `prisma7.config.ts`.
  Pass `--config prisma7.config.ts` explicitly to Prisma CLI commands.
- The User and Better Auth schemas are documented in `docs/schema.md`. Migration
  `20261128000100_better_auth` creates user, session, account, and verification
  tables and has been applied to the configured database. Password hashes belong
  to `Account.password`, not User. User/foreign-key UUID types are aligned.
- Every auth model needs a Prisma `@default(uuid(7))` ID default: the installed
  Better Auth Prisma adapter may omit IDs in UUID mode. These are client-side
  generators, not SQL defaults. Preserve them and regenerate after schema changes.
- Location and LocationAssignment tables are implemented in
  `20261129000100_locations_and_assignments`. Assignment PK is `(userId, locationId)`;
  names are non-blank but not unique. Preserve the SQL-only name CHECK and restrictive
  FKs. Manager-only location create/list UI is at `/manager/locations`, using
  shared manager checks. Assignment management is at `/manager/assignments` with
  manager-only Server Actions; new assignees must have STAFF role. Unassign removes
  only the link. See `docs/location-assignments.md` for tested behavior and limits.
  See `docs/locations.md` for tested behavior and remaining browser checks.
- `pnpm test:db:locations` explicitly runs a live database constraint test using
  synthetic records and transaction rollback; it is not part of default `pnpm test`.
- Category and Item are migrated in `20261130000100_categories_and_items`.
  Preserve SQL-only lower(name)/lower(sku) unique indexes and value CHECKs.
  ReorderLevel is non-negative Decimal(18,3); Item has no persisted on-hand balance.
  IDs/creator/category references are UUID; descriptions are non-null text, units
  non-blank text, and archivedAt is nullable. Category create/list/edit UI is at
  `/manager/categories` with manager-only Server Actions, server-derived creator,
  and friendly case-insensitive conflicts. Manager item create/edit/archive/restore
  is at `/manager/items`; detail pages show paginated audit history. Reuse
  `lib/items/change-item.ts` for atomic item/event writes and locked permission/
  previous-value checks. No item deletion or persisted on-hand quantity.
  `pnpm test:db:catalog` is an explicit rollback-only database suite.
- ItemEvent is migrated in `20261130000200_immutable_item_events`; see
  `docs/item-history.md` for payload contracts and SQL-vs-JSON null rules.
  Preserve SQL-only payload CHECK, reject-mutation function, UPDATE/DELETE/TRUNCATE
  triggers, and restrictive actor/item FKs. Run `pnpm test:db:item-history` explicitly.
  The table does not automatically audit arbitrary Item writes; the item service
  writes events atomically. All future import/mutation paths must follow this rule.
  Staff/manager notes are implemented with `lib/items/add-note.ts`, shared note
  form and timeline on `/stock/[id]` and manager item detail. Notes are allowed on
  archived items and do not require location assignment. Session-derived author,
  server timestamp, nonblank max-2,000 text; never rewrite/delete notes. Event UUID
  doubles as the idempotency key; preserve it on failures. No new migration.
  `pnpm test:db:items` explicitly checks lifecycle/history
  and audit-failure rollback using synthetic records in a rollback-only transaction.
  See `docs/items.md` for normalization, archive/no-op policy and browser gaps.
- Shared page-of-20 pagination lives in `lib/pagination.ts`; old location helper
  exports are compatibility aliases. Preserve consistent server-side page reads.
- Global low-stock alerts are implemented at `/alerts` with root-navigation count.
  `20261201000200_low_stock_alerts` is applied after explicit owner approval and
  backfills current active low-stock items. See `docs/low-stock-alerts.md`.
  All active users read; only active managers dismiss, shared across everyone.
  Item/reorder/archive/restore and stock mutations call `syncLowStockEpisode`
  inside the SAME actor -> item locked transaction. Never sync on a read.
  Recovery resolves; a later drop opens a fresh episode. Archive resolves; restoring
  low stock opens fresh. Dismiss a specific episode UUID, not just an item ID.
  Preserve SQL-only one-open partial unique index and dismissal-pair CHECK.
  `pnpm test:db:alerts` uses/removes an isolated synthetic schema, never public data.
  Stock/item services require this migration; production app code rollout and
  authenticated alert browser verification remain separate steps.
- `pnpm seed:demo` manually adds the approved demo catalogue (4 Demo categories/
  12 DEMO- SKUs) through existing manager services, including CREATED item events.
  Never auto-run on build/deploy. It skips existing case-insensitive names/SKUs
  without updates; no accounts, locations or movements. Requires one active
  manager or explicit DEMO_MANAGER_ID. See `docs/demo-catalog.md`.
- Requirement 6 item discovery is implemented on shared `/stock`, via guarded
  `app/lib/stock.ts`, `lib/items/discovery.ts` and shared validation/URL helpers.
  Search name/SKU literally; category/location/status/low-stock filters; numeric
  on-hand/reorder and name sorting; consistent server-side counts/pages. Selected
  location scopes displayed stock/sort/reorder comparison and includes zero-stock
  items; no location means global totals. This owner-approved view scope is NOT
  future global alert semantics. Preserve parameterized SQL and allowlisted sorts.
  `pnpm test:db:discovery` is explicit and rollback-only. No migration was needed.
- Dashboard (requirement 8) is implemented on `/` with an Asia/Kolkata/Monday
  reporting window, a captured clock, five sequential repeatable-read queries,
  exact-string aggregation, unit-separated category/location tables and
  server-rendered SVG charts. See `docs/dashboard.md`.
- CSV requirement 7 is implemented: manager item import at `/manager/items/import`,
  bulk receipt import at `/stock/import`, and full item-by-location export at
  `/stock/export`. Imports are row-at-a-time through `changeItem`/`recordMovement`
  with per-row results; receipt retries replay via deterministic request IDs. See
  `docs/csv.md`. `pnpm test:db:import` uses an isolated schema; `test:db:export`
  is rollback-only. Authenticated browser uploads/downloads remain pending.
- Stock ledger is implemented in `lib/stock/record-movement.ts` and `/stock`, with
  migration `20261201000100_stock_ledger` applied to the configured app/public
  database after explicit owner approval. Confirm future production migrations; see
  `docs/stock-ledger.md`. Client generation/build does not apply the migration.
- All movement writers must lock/recheck the actor then lock the Item row and read
  balances AFTER that lock in READ COMMITTED. Staff need both transfer assignments;
  issues/adjustments/transfers cannot leave local stock negative, even for managers.
  Reuse the service for future CSV; never insert movements directly in app code.
  Exact derived sums use SQL numeric + scaled BigInt, not Number.
- Movement requestId is unique and replay compares actor + normalized payload.
  Same request reuses the movement; changed payload/actor conflicts. Preserve keys
  on uncertain failure. Stock ledger UPDATE/DELETE/TRUNCATE are blocked by SQL
  triggers. Do not rewrite movements to correct mistakes.
- `pnpm test:db:stock` applies all migrations and commits synthetic fixtures in a
  unique temporary schema, runs real concurrent transactions, then removes only
  that schema. It does NOT migrate/edit public tables. Other DB suites remain
  rollback-only. Owner reports stock workflows verified for both roles; assistant
  has not run authenticated browser tests. Note browser verification remains pending.
- Generic manager authorization lives in `lib/authorization.ts`; existing staff
  provisioning aliases reuse it. Protect location reads and every Server Action,
  not only navigation. Never accept location creator identity from form input.
- Assignment writes lock actor/target user rows in stable ID order and recheck
  roles/status inside a transaction. assignedById comes from the manager session.
  Inactive STAFF links do not reactivate accounts; legacy links can be removed
  even after promotion. Movement authorization is enforced by the shared ledger service.
- Better Auth login/logout and a protected home page are implemented; see
  `docs/authentication.md` for verification and pending live-database checks.
  Session creation and protected page reads check active status. Item/category/
  location/assignment mutations require managers; stock writes enforce role and
  location permissions. Notes require an active staff/manager. Public registration stays disabled.
  Active managers can create STAFF through `POST /api/staff`.
  Staff creation also has a manager-only `/staff/new` page linked from home;
  Server Actions and the JSON endpoint must share permission policy and recheck
  current role/status. Never retain the initial staff password in returned state.
  Bootstrap the first manager manually with `pnpm bootstrap:manager`; see
  `docs/account-provisioning.md`.
  Never run it with real credentials without owner authorization. Better Auth
  generates UUIDs.
- `pnpm test` uses Node's built-in runner and isolated Better Auth memory storage;
  it does not create live PostgreSQL accounts or prove database integration.
- The database host and remaining inventory-authorization design remain
  undecided. Propose and record consequential choices before
  introducing them; do not silently replace the selected stack.
- Verify free-tier eligibility, limits, and database connection pooling before
  deployment. Planned hosting is not evidence of a successful deployment.

Preserve the generated Next.js instructions below.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Required application behavior

All ten goals are required for a complete submission. Their detailed rules are
acceptance criteria, not optional polish.

### 1. Accounts and roles

- Sign in with email and password.
- Support at least inventory managers and warehouse staff.
- Managers can create/edit/archive/restore items, maintain categories, create
  locations, set reorder levels, manage staff-location assignments, and record
  every movement type at every location.
- Staff can record receipts, issues, and transfers only at assigned locations.
  They cannot create items or locations, record adjustments, or manage assignments.
- Enforce authentication and authorization on the server for every protected
  operation. Hiding UI controls is not an authorization mechanism.

### 2. Items and categories

- Each item has a SKU, name, description, unit of measure, reorder level, and
  category; managers can edit these fields.
- Categories are a manager-maintained list, not free text per item.
- Support archiving and restoring items.
- Archived items disappear from normal day-to-day lists and reject all new
  stock movements, including CSV receipts. Retain their existing history.

### 3. Stock movements

- Support receipt, issue, transfer, and adjustment.
- Each movement belongs to exactly one item and records its type, quantity,
  location information, and the authenticated person recording it.
- Transfers record both source and destination.
- An item detail view shows its full movement history in a deterministic order.

### 4. Append-only ledger

- Recorded movements can never be edited or deleted, including by managers.
- Never store or directly edit an item's on-hand quantity. Derive it from ledger
  entries: receipts + incoming transfers - issues - outgoing transfers + signed
  adjustments.
- A transfer must be atomic: either both location effects commit or neither does.
- The server rejects transfers that would leave either location negative.
- Every adjustment requires a meaningful, non-blank reason; reject it otherwise.
- Correct mistakes with new, auditable movements, not mutation of old entries.

### 5. Staff-location assignments

- Staff and locations have a many-to-many relationship.
- Only managers create or change assignments.
- Validate location permissions on the server, including CSV and other bulk paths.
- Managers can act at all locations.

### 6. Server-side item discovery

- Search item name and SKU.
- Filter by category, location, archived status, and at-or-below-reorder.
- Sort by name, on-hand quantity, or reorder level.
- Paginate and return the total matching count.
- Perform search, filtering, sorting, and pagination on the server/database, not
  by downloading the whole catalogue to the browser.

### 7. CSV import and export

- Import items and bulk stock receipts.
- Import every valid row even when other rows fail.
- Return row-specific results identifying exactly which rows failed and why.
- Apply the same validation, authorization, archive checks, and ledger rules as
  individual operations. A failed row must not leave partial writes.
- Export current on-hand quantities for every item by location as CSV.

### 8. Dashboard

- Show active-item count, items at or below reorder, movements recorded today,
  and distinct items moved this week.
- Show on-hand stock broken down by category and location.
- Chart receipt and issue volume over the last eight weeks.
- Count unique items for "distinct items," not movement rows. Do not accidentally
  count transfer ledger legs as separate business movements.

### 9. Immutable item timeline

- Record item creation, every field change with old/new values and actor, and
  notes staff leave on items.
- Include notes in the same timeline as field changes.
- No timeline entry or note may be edited or deleted, including by managers.
- Preserve both this audit timeline and the stock movement history; they serve
  different purposes.

### 10. Low-stock alerts

- Evaluate stock summed across all locations.
- An item is low-stock when its total quantity is at or below its reorder level.
- Provide an alerts area and a count badge in navigation.
- Managers can dismiss an alert for a specific item.
- While that item remains low-stock, do not recreate the dismissed alert on every
  read or movement.
- Once stock rises above reorder and subsequently falls to or below reorder
  again, the alert must reappear.
- Persist enough state to preserve this behavior across requests and restarts.

## Data integrity and security guardrails

These are implementation safeguards, not claims that a schema is already chosen.

- Put business rules in a reusable server-side layer so UI submissions, server
  actions/route handlers, imports, and seed utilities do not diverge.
- Derive the actor and role from the authenticated session, not client input.
- Validate all untrusted inputs server-side, including CSV fields, identifiers,
  quantities, reasons, sort keys, page sizes, and filter values.
- Use safe parameterized database access. Allowlist dynamic sorting fields.
- Use foreign keys, appropriate uniqueness/check constraints, and transactions;
  document which guarantees are enforced in PostgreSQL versus application code.
- Enforce ledger and audit immutability at the persistence boundary, not just by
  omitting edit buttons. Keep item mutations and their audit records atomic.
- Explicitly design concurrency handling. A read-balance-then-insert sequence
  without suitable locking or isolation can allow concurrent transfers to
  overspend stock even when each request passes its initial balance check.
- Do not introduce a mutable balance table as the source of truth or persist
  on-hand totals in item records.
- Handle transaction failures and retries deliberately; avoid duplicate receipts
  or transfers from accidental resubmission.
- Hash passwords using an appropriate maintained authentication solution.
  Never store plaintext passwords or expose hashes/session secrets to clients.
- Keep database credentials and secrets server-only in environment variables,
  never in source control or `NEXT_PUBLIC_*` variables.
- Add a sanitized environment-variable example when configuration is introduced.
- Do not log passwords, connection strings, or session tokens.
- Consider CSV formula injection when exporting user-controlled text.
- Do not reset databases, delete user data, rewrite existing migrations, or
  alter production infrastructure without explicit authorization.

## Decisions to resolve before dependent implementation

The brief leaves some details open. Document the chosen interpretation and ask
the owner when it materially affects security, scope, or behavior:

- Whether staff need assignment to both endpoints of a transfer.
- Whether issues and negative adjustments may produce negative stock; the brief
  explicitly forbids negative results for transfers but does not settle all types.
- Quantity precision, unit handling, SKU uniqueness/case normalization, and
  adjustment sign representation.
- Global versus location-filtered stock/reorder semantics in the item list.
- Business timezone, week boundaries, and aggregation of mixed units.
- Behavior of archived items in alerts, reporting, and exports.
- Whether alert dismissal is shared across managers and how reorder-level changes
  affect an existing low-stock episode.
- How users are provisioned; login is required, public registration is not
  explicitly required.

Do not present proposed interpretations as requirements from the assignment.

## Development workflow

1. Inspect the existing implementation and relevant docs before editing.
2. State the intended behavior, acceptance checks, assumptions, and exact files
   likely to change. Keep work within the requested task.
3. Build small, complete vertical slices. Prefer existing conventions and avoid
   speculative infrastructure or unnecessary services.
4. Keep database code, secrets, and privileged logic on the server. Use client
   components only where browser interactions require them, following the installed
   Next.js documentation.
5. Include useful validation errors, loading/empty/error states, accessible form
   labels, and clear success/failure feedback.
6. Test business rules and real request paths, not only UI rendering.
7. Update documentation and actual progress as work happens.
8. Report changed files, checks run and their actual results, limitations, and the
   next smallest task. Never claim an unrun test or an unverified feature works.

Suggested implementation order, subject to an agreed plan:

1. Resolve foundational choices and document schema/acceptance checks.
2. Database migrations, authentication, roles, and location assignments.
3. Categories, item lifecycle, and immutable audit records.
4. Ledger, atomic transfers, adjustments, and concurrency tests.
5. Item discovery, movement history, and notes.
6. CSV imports/export, dashboard, and alert lifecycle.
7. Demo data, end-to-end verification, deployment, and submission review.

The assignment suggests about 12 hours total, roughly two hours a day over a
week. This is a planning guide, not a reason to skip integrity checks. If time
runs short, finish fewer goals properly and honestly mark the others partial.

## Commands and verification

Run commands from this directory, the Next.js application root:

```sh
pnpm install
pnpm dev
pnpm lint
pnpm exec tsc --noEmit
pnpm build
pnpm start
```

`pnpm start` requires a successful production build. Check `package.json` for
the current scripts before using them. Run `pnpm test` for the Node built-in auth
endpoint tests (Node 24 supports their TypeScript stripping).
Do not report lint/build/type-check as a replacement for behavioral tests.

Critical test coverage should include:

- Direct unauthorized requests, manager/staff differences, and assigned versus
  unassigned locations, including imports.
- Every movement type, immutable history, required adjustment reasons, archived
  item rejection, and derived balances at each location.
- Atomic transfer rollback, insufficient stock, and concurrent transfer attempts.
- Item changes with old/new values and immutable notes.
- Server-side search, every filter and sort, pagination, and total counts.
- Mixed valid/invalid CSV rows, precise row errors, and export quantities.
- Dashboard calculations and date boundaries.
- Alert dismissal, remaining below reorder, recovery above reorder, and a second
  low-stock crossing, including after reload.
- End-to-end login, create item, receive, transfer, issue, inspect history, and
  verify the resulting stock.

## Documentation and git requirements

Maintain the existing assignment files; do not create a parallel documentation
tree or replace them with unrelated templates:

| File | Required content |
| --- | --- |
| `docs/architecture.md` | Components, communication, runtime/hosting, one end-to-end request path, and what was not built. |
| `docs/schema.md` | Every table's columns/types, relationships, database/application constraints, deliberate denormalization, and likely failure points at 100x data. |
| `docs/plan.md` | Sessions, build order and reasons, estimates versus actual time, scope cuts, and progress. |
| `docs/decisions.md` | At least five genuine decisions with alternatives and reasons, including at least one actually reversed decision. |
| `docs/ai-prompts.md` | Actual prompts in order, grouped by purpose, results, failed output, and corrections. |
| `SUBMISSION.md` | Links, reviewer notes, credentials for each role, stack, honest status for all ten goals, actual time, next steps, and weaknesses. |

- Record real decisions and real AI failures; never invent history to satisfy a
  checklist. The owner must understand and be able to explain submitted code.
- Preserve user changes. Do not delete unrelated content without authorization;
  flag submission content that needs owner review.
- The assignment requires a public GitHub repository and meaningful incremental
  commits. When committing is requested, commit completed steps as they happen;
  do not fabricate a retrospective commit history, squash everything into one
  initial commit, or push without authorization.
- Never commit `.env` secrets, build output, or `node_modules`.

## Deployment and definition of done

- Use free tiers only; the selected app host is Vercel. Select and document a
  compatible PostgreSQL host and production connection strategy.
- Deploy only when authorized. Verify the live URL rather than assuming a
  successful local build means deployment works.
- Seed sufficient demo data to exercise locations, roles, movements, reporting,
  and alerts. Demo balances must come from ledger movements.
- Put working demo credentials for every role in `SUBMISSION.md`. Use dedicated
  demo accounts, never personal or production credentials.
- Document host sleep/cold-start behavior. If deployment fails, record attempts
  and the blocker honestly; the assignment permits submission with that limitation.
- Submit the public repository URL, live application URL, and completed
  `SUBMISSION.md` committed to the repository.
- A feature is done only when its required behavior works through the server,
  persists correctly, respects permissions/invariants, has relevant verification,
  and is documented. UI-only placeholders do not count.
- The ten goals define full completion. Barcode lookup, reorder suggestions,
  unit conversions, cycle counts, suppliers, email digests, serial/lot tracking,
  pick lists, and location labels are optional and cannot substitute for them.
