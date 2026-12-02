# Decisions

Log the decisions that actually shaped this codebase — the ones where a real alternative existed and
you picked one. At least five entries. For each: what you chose, what you rejected, and why. At least
one entry must be a decision you later reversed — say what changed your mind. It can be any entry
below, not necessarily the last one; add a **Later reversed:** line to whichever one it is.

## Decision 1 — Next.js for frontend and backend, hosted on Vercel

- **Chose:** Use Next.js for both the client-facing interface and server-side application logic, and deploy the application on Vercel's free tier.
- **Rejected:** A separately hosted frontend and backend for this implementation.
- **Why:** Next.js lets us build both parts in one application and deploy them together on Vercel, aligning with the assignment's free-hosting requirement.
- **Trade-offs / follow-up:** Verify that the deployment fits Vercel's current free-tier eligibility and resource limits. Server-side authorization, validation, and stock transaction handling remain required; using one framework does not replace these checks.
- **Status:** Selected by the project owner; not yet implemented or deployed.

## Decision 2 — PostgreSQL for persistent data

- **Chose:** PostgreSQL as the application database.
- **Rejected:** A storage approach without ACID transaction guarantees for stock operations. No specific competing database was evaluated or rejected yet.
- **Why:** PostgreSQL provides ACID properties: atomicity, consistency, isolation, and durability. These support reliable inventory records, especially transfers that must either complete at both locations or not happen at all.
- **Trade-offs / follow-up:** ACID support alone does not prevent every inventory race condition. We still need appropriate database constraints, transaction boundaries, and concurrency handling to enforce stock rules. Choose a free PostgreSQL hosting provider and a connection strategy compatible with Vercel before deployment.
- **Status:** Selected by the project owner; hosting provider and database access library are not yet decided.

## Decision 3 — Deactivate users instead of deleting historical actors

- **Chose:** Add `User.isActive`, defaulting to `true`, to represent disabled accounts without removing their identity.
- **Rejected:** Deleting a user as the normal way to revoke their access.
- **Why:** Movements and timeline entries need to retain who performed each action after a staff member leaves.
- **Trade-offs / follow-up:** Login and every authenticated-request path must check active status, including existing sessions. This field is an owner-approved safeguard, not an explicit assignment requirement. Those checks are not implemented yet.

## Decision 4 — Remove the Prisma 8 integration

- **Chose:** Remove the installed Prisma 8 release-candidate packages, runtime client, configuration, and contract artifacts at the owner's request. Preserve the User design as documentation.
- **Rejected:** Keeping the current Prisma 8 integration in the application.
- **Why:** The owner requested removal after discussion of the mismatch between Prisma 8's new client API and Better Auth's installed Prisma adapter.
- **Later reversed:** The earlier user-provided Prisma 8 integration is no longer the selected database access approach. This reverses that actual implementation choice, not the Next.js or PostgreSQL decisions.
- **Follow-up:** No replacement ORM/version is approved by this removal request. Authentication and database access must be selected explicitly before rebuilding the schema.

## Decision 5 — Use Better Auth credential storage and UUID-compatible keys

- **Chose:** Use the owner's Better Auth-generated models with Prisma 7; store credential hashes in `Account.password`, match auth foreign keys to `User.id` as UUID, and configure Better Auth UUID generation.
- **Rejected:** A second required `User.passwordHash` column and text foreign keys referencing a native UUID key.
- **Why:** Better Auth does not populate the extra user password column, and PostgreSQL needs compatible foreign-key types. The existing database had no application tables, so these corrections did not remove stored user data.
- **Later reversed:** The earlier standalone user-owned password-hash design was replaced when the owner integrated Better Auth's credential model.
- **Migration approach:** Preserve the applied empty `0_init`, review SQL from a read-only database/schema diff, then apply a new transactional migration with `prisma migrate deploy`. Do not reset or rewrite migration history.
- **Limitations:** Migration and schema alignment do not implement inventory permissions, inactive-user session rejection, or prove end-to-end authentication.

## Decision 6 — Cookie-backed login and server-side active-user checks

- **Chose:** Reuse Better Auth's sign-in/sign-out endpoints, same-origin browser requests, and HTTP-only session cookies. Check current active status at session creation and protected server reads.
- **Rejected:** Custom password/session endpoints, localStorage session tokens, and authorization based only on hidden buttons or a cached browser session.
- **Why:** Reusing the existing library limits custom security code; a fresh user lookup prevents stale active-status data from granting access to protected pages.
- **Scope:** Disable public sign-up during this login-only slice. Controlled provisioning remains to be agreed; no accounts were created. Future inventory endpoints must call the server authorization layer themselves.
- **Verification:** Node built-in tests exercise the shared production auth options with Better Auth's memory adapter, without touching live data. Database/browser authentication checks remain pending.

## Decision 7 — Reuse shadcn/ui primitives

- **Chose:** Use the owner's installed shadcn/ui `base-nova` components and theme for authentication UI: Button, Input, Label, and Card.
- **Rejected:** Separately hand-styled buttons and form controls alongside the shared UI system.
- **Why:** The owner requested shadcn/ui; shared primitives keep styling, focus, and disabled behavior consistent.
- **Later reversed:** The initial custom logout-button component was removed in favor of a logout form composed from the shared Button. Authentication behavior remains unchanged.

## Decision 8 — Shared Zod input validation

- **Chose:** Use the already installed Zod library for reusable runtime schemas and inferred TypeScript input types, starting with `lib/validations/auth.ts`.
- **Rejected:** Separate hand-written client/server validation rules or treating TypeScript types as runtime input validation.
- **Why:** The owner requested Zod. A shared schema keeps login normalization and input checks aligned while preserving server-side enforcement.
- **Details:** Login validates email and non-empty password without modifying passwords or imposing registration-strength rules. Better Auth's before hook returns a `context.body` override so normalized inputs reach its endpoint.
- **Tooling:** Enabled `allowImportingTsExtensions` with the existing `noEmit` setting so Node's TypeScript-stripping test runner can resolve the shared schema's explicit `.ts` import in the auth options module.

## Decision 9 — Follow shadcn's Next.js Server Action form pattern

- **Chose:** `next/form`, `useActionState`, shadcn Field/Spinner primitives, and a real login Server Action with Better Auth's `nextCookies` plugin.
- **Rejected:** Keeping manual submit/pending/error state or only mimicking the example's appearance with a client action.
- **Why:** The owner supplied the example and its official Next.js forms guide. A typed returned state gives one place for validation and submission outcomes.
- **Trade-off:** Server API calls need explicit cookie forwarding and separately verified abuse controls. Do not assume auth-route rate limiting also covers the Server Action.
- **Security adaptation:** Preserve email on failure, not passwords; return generic errors and no tokens. No toast is necessary immediately before successful navigation.

## Decision 10 — Manager-controlled staff creation and manual first-manager bootstrap

- **Chose:** Keep public signup disabled, expose manager-only `POST /api/staff`, and provide a manually run environment-configured bootstrap for the first manager.
- **Rejected:** Public staff registration, allowing client-selected roles, or an unauthenticated first-manager HTTP endpoint.
- **Why:** The owner approved manager-only provisioning after discussing how the first manager is created.
- **Implementation:** Reload caller role/status, enforce same-origin JSON, validate strict Zod inputs, and use an internal Better Auth instance with fixed server-owned role and no auto-login. Create user/credentials transactionally; serialize duplicate emails and initial-manager bootstrap with advisory locks.
- **Safety:** Refuse existing emails/managers rather than overwriting/promoting. Do not expose credential values, auth tokens, or new-account cookies. The script is manual and was not run with real credentials.
- **Trade-offs:** Added `tsx` as a dev tool for the bootstrap's generated TypeScript client imports. Initial-password delivery, password rotation/reset, audit events, abuse limits, and a management UI remain separate work. PostgreSQL creation/concurrency still need integration testing.

## Decision 11 — Prisma defaults for all auth-model IDs

- **Chose:** Add Prisma-generated UUID v7 defaults to Session, Account, and Verification IDs, matching the existing User generation strategy without changing their text column types.
- **Rejected:** Assuming Better Auth always supplies IDs when configured with `generateId: "uuid"`, or changing TLS settings in response to an unrelated ID-validation failure.
- **Why:** The installed Prisma adapter omitted Account.id in the live bootstrap path. Prisma rejected the credential insert; memory-adapter tests did not expose this assumption.
- **Evidence:** Rollback-only PostgreSQL reproduction failed before the fix and passed account creation/login/session/verification ID checks after regeneration. All synthetic data was rolled back. A live schema diff confirmed no database migration was needed.
- **Limitations:** Raw SQL inserts still need explicit IDs; these defaults are Prisma-managed, not database defaults. Real committed bootstrap, browser session forwarding, and concurrency checks remain separate.

## Decision 12 — Manager staff form reuses the provisioning service

- **Chose:** Add `/staff/new` with the established shadcn/Zod/useActionState/Server Action pattern, calling `provisionAccount` directly with fixed STAFF role.
- **Rejected:** Self-fetching our JSON API from a Server Action, relying only on a hidden link/page guard, or returning a newly created account's credentials to the client.
- **Why:** Direct service reuse avoids unnecessary internal HTTP/cookie handling. Shared permission policy and current-user reads keep endpoint and action checks aligned.
- **Behavior:** Redirect unauthorized page visits; return safe action errors on expired/non-manager sessions. Keep name/email on failure, clear form on success, never retain password in returned state. Creation does not auto-sign in the new staff.
- **Verification:** Isolated workflow tests cover manager-session preservation, staff login, duplicate denial, staff denial, and blocked signup. Actual authenticated browser/live PostgreSQL form execution remains unverified.

## Decision 13 — Explicit staff/location join table

- **Chose:** Implement the approved Location/LocationAssignment foundation with native UUID references, composite `(userId, locationId)` assignment PK, assigning-manager reference, restrictive deletion, and lookup indexes.
- **Rejected:** Arrays of location IDs on User, duplicate assignment rows, or cascading deletion of users/locations through assignment operations.
- **Why:** This directly represents the required many-to-many relationship and retains creator/assigner identity without introducing unrelated inventory features.
- **Scope:** Non-blank location names are enforced in SQL. Name uniqueness is not introduced without approval. Role and active-status enforcement belong in the upcoming server operations, not an unsupported cross-table CHECK.
- **Verification:** Additive migration applied and Prisma Client regenerated. Explicit live test uses transaction rollback to test constraints without leaving demo data; default tests remain independent of live database writes.

## Decision 14 — Manager location page and service-level authorization

- **Chose:** `/manager/locations` with the existing shadcn/Zod/Server Action form pattern, an authorized server-side list of 20 per page, and session-derived creator identity.
- **Rejected:** Client-only permission checks, client-supplied createdById, unbounded browser-side listing, or moving existing working routes just to introduce a manager namespace.
- **Why:** The owner approved create/list location management. Guarding page data and each mutation protects direct calls and stale forms; shared manager policy prevents staff/location checks drifting apart.
- **Details:** Count and rows use a repeatable-read snapshot, newest-first stable sorting, and safe pagination. Revalidate after creation; do not silently add name uniqueness. Optional descriptions normalize to null.
- **Trade-offs:** Form input limits are 100 characters for name and 2,000 for description. Location counts/offset pages may need optimization at scale. Browser create/refresh checks and assignment management remain pending.

## Decision 15 — Transactional manager assignment operations

- **Chose:** `/manager/assignments` with separate assign/unassign Server Actions, shared UUID validation and manager policy, session-derived assigner, and transactional current-role checks.
- **Rejected:** Trusting picker contents/hidden fields, assigning manager accounts, or deleting users/locations when removing a link.
- **Why:** The owner approved manager-only many-to-many assignment management. Ordered user-row locks stabilize actor/target roles while the write occurs; PK errors remain the duplicate safety net.
- **Behavior:** STAFF may be inactive but assignment never enables the account. Unassign is idempotent and can clean up a legacy link after role promotion; assigning new links still requires STAFF.
- **Trade-offs:** Assignment rows are paged but picker options load all minimal-field staff/locations for this small-distributor slice. No bulk UI, transfer policy, or stock-operation authorization is implied. Browser/concurrency checks remain pending despite isolated and rollback-only DB coverage.

## Decision 16 — Catalog uniqueness and exact reorder thresholds

- **Chose:** Owner-approved case-insensitive unique Item SKU and Category name, plus non-negative Item reorderLevel stored as Decimal(18,3).
- **Rejected:** Case-sensitive duplicate identifiers/categories, floating-point reorder thresholds, or optional unit conversion work.
- **Implementation:** SQL unique indexes on lower(sku)/lower(name) preserve display case without requiring citext. SQL CHECKs reject blank required labels, negative reorder values, and numeric NaN. Creator/category FKs restrict deletion.
- **Trade-offs:** Functional uniqueness is not a Prisma `@unique` field; use IDs for findUnique and explicitly case-insensitive lookup for business keys. Preserve SQL-only indexes/CHECKs in future migrations; normal Prisma diffs are not comprehensive verification for these objects.
- **Scope:** Required non-null description (empty text permitted), non-blank unit text, and nullable archive timestamp. No persisted balance, timeline, stock ledger, CRUD UI/API, or unit conversion. Future services must normalize input, enforce manager permissions, and audit item changes.
- **Evidence:** Migration applied, client regenerated, rollback-only PostgreSQL tests passed, 51 existing tests/lint/build passed, and no Prisma schema difference reported. No persistent demo data.

## Decision 17 — Category manager create/edit forms and shared pagination

- **Chose:** `/manager/categories` with paged server reads, a create form, per-row expandable edit forms, shared Zod input, fixed create/edit Server Actions, and transaction-level active-manager checks.
- **Rejected:** User-supplied creator identity, client-only permission checks, duplicate-name prechecks as the sole guard, or editing category IDs/creator to implement renaming.
- **Why:** The owner approved category management. SQL uniqueness handles races; updates change only name so existing item references and original creator remain intact.
- **Implementation:** Shared `lib/pagination.ts` extracted from existing location helper, keeping aliases for compatibility. Shadcn form controls/useActionState match established conventions. Duplicate errors are field-specific; missing rows/other failures are safe messages.
- **Limits:** No category deletion/audit, item mutation, optimistic edit-conflict detection, or extra features. Authenticated browser create/edit/refresh remains unverified; isolated tests and rollback-only PostgreSQL checks passed.

## Decision 18 — Database-enforced append-only item events

- **Chose:** ItemEventKind enum and ItemEvent table with typed JSONB snapshots, actor/time, restrictive references, conditional payload CHECK, and PostgreSQL triggers rejecting UPDATE/DELETE/TRUNCATE.
- **Rejected:** UI-only immutability, editable/deletable standalone notes, cascade removal of audit rows, or treating Prisma schema diff as proof of trigger protection.
- **Why:** The assignment requires permanent item history even for manager actions. Database enforcement protects ordinary Prisma/raw SQL writes; no application-role bypass exists.
- **Payload:** Created snapshots are objects; field changes have allowed fields and distinct JSON values; lifecycle uses archivedAt JSON-null/string pairs; notes are non-blank. SQL NULL and JSON null have distinct meanings.
- **Limits:** An owner/superuser can alter schema protections. Shape checks do not prove the actual previous Item value or timestamp format. Future server services must derive actor/snapshots and write Item/events atomically; no auto-audit UI/API is implemented here.
- **Evidence:** Migration applied, client regenerated, live rollback-only tests passed inserts/malformed values/FKs/Prisma and raw rewrite rejection/TRUNCATE and trigger presence. Existing 59 tests, prior DB suites, lint, build, and migration checks passed; no test data retained.

## Decision 19 — Shared item mutation service with atomic audit writes

- **Chose:** Manager-only item lifecycle service with actor/item locks, shared Zod,
  exact decimal strings, and item/history writes in a single transaction.
- **Rejected:** Writing audit rows after committing changes, browser-supplied old
  values/actor, decimal conversion through Number, item deletion, and auto-audit
  triggers that would need hidden session/actor state.
- **Why:** History must exist from the first item write; reusable service policy
  supports later CSV. Locking obtains current previous values under concurrent
  edits. SQL unique SKU index handles conflicts including archived items.
- **Policy:** Stale edits are last-write-wins, archived fields remain editable,
  unchanged edits/repeated archive/restore are no-ops. Category audit values store
  IDs rather than guessing historic display names. Snapshots use decimal strings.
- **Verification:** 67 isolated tests and rollback-only database lifecycle/failure
  tests passed, with injected audit errors verifying rollback of item writes.
  Authenticated browser/concurrent HTTP tests remain pending. Future direct
  Prisma/SQL writers must not bypass this service; no database auto-audit is claimed.

## Decision 20 — Transfer permissions and non-negative location stock

- **Approved by owner:** Staff must be assigned to both source and destination to
  record a transfer. Assignment means application permission, not physical presence.
  Active managers can transfer between any locations without assignment.
- **Approved by owner:** Issues and adjustments must not leave the affected
  location's stock below zero, including manager actions. Negative adjustments
  remain allowed when the resulting balance is non-negative and a reason is given.
- **Rejected:** Source-only staff transfer permission and allowing negative stock
  to compensate for receipts entered late.
- **Scope:** Transfer non-negativity is already required by the assignment; issue/
  adjustment protection and both-endpoint permissions resolve its open questions.
  These are approved requirements, not implemented ledger behavior.
- **Acceptance checks for implementation:** Deny staff assigned to only one endpoint;
  allow both-endpoint staff and active managers. Permit a resulting balance of zero;
  reject a negative balance at the affected location even if other locations have
  stock. Concurrent debits must not collectively overspend. Reject without partial
  ledger writes, and enforce the same policy for all future write/import paths.

## Decision 21 — One-row transfers, item locks and persistent request identity

- **Chose:** One StockMovement row per business operation, including both endpoints
  for transfers. Derive stock from grouped numeric ledger sums. Use actor -> item
  row locks in READ COMMITTED, with balance reads after the item lock.
- **Rejected:** Mutable stock balances, independently committed transfer legs,
  unlocked read-then-insert, and optimistic assumptions about staff assignments.
- **Why:** One insertion cannot leave a half-transfer. Item locks are a simple,
  verifiable serialization point shared with archive operations. Actor locks also
  coordinate with existing assignment changes. This intentionally limits same-item
  and same-actor throughput in exchange for understandable correctness.
- **Exact arithmetic:** Store Decimal(18,3), aggregate with SQL numeric, then combine
  decimal sums using BigInt thousandths. This is an implementation refinement over
  the proposed Decimal arithmetic: it avoids floating point AND default Decimal
  arithmetic precision limits on large accumulated totals.
- **Idempotency:** Unique requestId and normalized actor/payload comparison. Same
  request replays even after archive/unassignment, but requires an active actor;
  changed payload/actor conflicts. Retry only P2034/P2002, at most three attempts.
- **Verification:** Real committed concurrency and post-insert rollback tests
  passed in disposable synthetic schemas. SQL CHECKs/immutability triggers were
  exercised. Public migration and authenticated browser verification remain pending.
- **Operational boundary:** Do not silently migrate potentially production-connected
  tables. The migration is prepared, client generated and isolated tests pass;
  owner target confirmation is required before the application database migration.

## Decision 22 — Notes as immutable events shared across both role views

- **Chose:** Append NOTE ItemEvents for active staff and managers on any existing
  item, including archived items; reuse the same timeline renderer and query in
  stock and manager detail. Notes are plain text, trimmed, 1–2,000 characters.
- **Rejected:** Editable standalone notes, client-supplied authors/timestamps,
  making staff enter manager-only pages, and restricting notes by stock assignment.
- **Why:** The assignment places notes in the same permanent timeline as field
  changes. Notes document an item rather than change stock, so location assignment
  is not needed. Archived items still benefit from explanatory notes.
- **Retries:** Existing event UUID is an opaque request key. Compare note kind,
  author, item and normalized text on replay; conflict rather than rewrite.
  This prevents retry duplicates without an additional table or migration.
- **Verification:** 85 isolated tests, expanded rollback-only history suite,
  existing item suite, lint/build and anonymous access checks passed. Authenticated
  note add/reload/cross-role viewing is still pending; owner stock-workflow
  verification was reported separately. No real data changed or deployment made.

## Decision 23 — Location-scoped discovery with PostgreSQL numeric filtering

- **Approved by owner:** Selected location scopes on-hand display, stock sorting
  and <= reorder filter, with zero-stock items included. Without a location use
  global totals. This does not change global low-stock alert requirements.
- **Chose:** Shared active-user `/stock` view, URL-driven GET form and one reusable
  parameterized CTE builder for count/page. Union ledger effects, left join zeros,
  compare/sort numeric values before serializing exact strings.
- **Rejected:** Browser filtering, mutable balances, source-only transfer sums,
  sorting numeric text, treating wildcard search input as SQL, or arbitrary sorts.
- **Why:** Every required search/filter/sort combination operates on full matching
  data before paging; totals stay consistent in a repeatable-read transaction.
  Preserving zero-stock catalogue items makes shortages visible at selected places.
- **Trade-offs:** Literal substring ILIKE and recomputed aggregates may need indexes/
  query optimization after measurement. Reference choices are unpaged; only the
  current item page is sent. No schema/index migration without evidence of need.
- **Evidence:** 92 tests, rollback-only discovery database checks, lint/build and
  anonymous HTTP checks passed. Authenticated browser discovery remains pending.

## Decision 24 — Persist global low-stock episodes at mutation time

- **Owner approved:** Exclude archived items, shared manager dismissal, immediate
  reorder-threshold crossing behavior, and fresh episodes when restoring low stock.
- **Chose:** LowStockEpisode rows (start/resolve/dismiss/actor), one-open partial
  unique index and paired dismissal CHECK. Mutations synchronize lifecycle in the
  same transaction under actor -> item locks; reads never create/reset episodes.
- **Rejected:** A boolean dismissed flag on Item, read-time reconciliation alone,
  per-manager dismissal, cached mutable balances and location-scoped alert totals.
- **Why:** A recovery/drop between page visits must still produce a fresh alert,
  and dismissals must survive restarts. Exact global ledger totals exclude transfers'
  net-zero effect. Stale forms identify an old episode, not whichever is current.
- **Rollout:** Additive migration backfills current active low stock under table
  locks without fabricating past episodes. Owner explicitly approved application;
  applied and verified 13 matching current episodes. Updated app services must be
  deployed before further production mutations; arbitrary old/direct writers bypass
  lifecycle hooks. No automatic app deployment.
- **Evidence:** 104 tests, isolated-schema backfill/lifecycle/concurrency/rollback/
  fresh-client tests, existing stock concurrency suite and four post-migration
  rollback DB suites passed. Browser verification remains pending.

## Decision 25 — Derive dashboard reports in PostgreSQL with unit-separated snapshots

- **Owner approved:** Asia/Kolkata business time, Monday week starts, active-only
  stock/low-stock metrics, dismissed alerts still counted as low, archived history
  in activity, current week plus seven previous weeks, and separate totals/charts
  per exact unit label.
- **Chose:** one repeatable-read report transaction with a captured clock and five
  sequential parameterized queries. Headlines derive from the immutable ledger;
  current category/location stock uses active items only; weekly receipt/issue
  series are zero-filled per observed unit. Exact `numeric` output stays as strings
  and only bounded SVG bar heights convert to Number.
- **Rejected:** a persisted balance/dashboard table, browser-side aggregation,
  combining incompatible units, visible-alert counts as the low-stock metric,
  parallel queries on the transaction's single pg connection, and JS Date
  round-tripping for SQL boundaries.
- **Why:** the report must agree with the ledger and alert semantics, survive
  restarts, avoid mixed-unit lies, and remain safe for exact decimals. A captured
  clock keeps every headline/chart boundary consistent within one snapshot.
- **Trade-offs:** sequential queries are simpler and avoid pg overlap warnings but
  are not parallel; ledger aggregation and eight-week scans may need measurement/
  index work at larger scale. Historical volumes use current item unit labels.
- **Evidence:** 110 default tests, lint/build/TypeScript and the rollback-only
  dashboard DB suite passed. The DB suite used a non-UTC session and covered IST
  midnight/Sunday/Monday/year boundaries, transfer counting, distinct items,
  dismissal/archive semantics, exact mixed-unit balances, zero weeks and aggregate
  precision. Anonymous production-mode redirect checks passed; authenticated
  browser review and deployment remain pending.

## Decision 26 — Full item-by-location CSV export with safe text cells

- **Chose:** a read-only, unfiltered `/stock/export` download containing every item
  and location, including archived items and zero balances. Rows carry item/location
  UUIDs because location names are not unique. Quantities are exact normalized
  decimal strings derived from the ledger. Text cells are quoted; formula-like
  starts are prefixed with an apostrophe.
- **Rejected:** exporting only active items or only non-zero balances, combining
  units, reusing the browser's current filter state, CSV via client-side table
  scraping, and persisting an export/balance snapshot.
- **Why:** the requirement asks for the current stock position, not the visible
  catalogue page. A full matrix avoids silently omitting zero or archived stock,
  and IDs prevent duplicate location names from making rows ambiguous. Server-side
  generation keeps permissions and exact ledger semantics authoritative.
- **Trade-offs:** the full matrix grows with items × locations and is materialized
  in memory. Very large catalogues may need streaming or a bounded export policy.
  Import is a separate slice (Decision 27).
- **Evidence:** 124 default tests, lint/TypeScript/build and the rollback-only
  export DB suite passed. Anonymous `/stock/export` streamed a login redirect.
  Authenticated download/spreadsheet verification and deployment remain pending.

## Decision 27 — Row-at-a-time CSV imports through the existing domain services

- **Chose:** process each CSV row in its own transaction and return a row-numbered
  result, keeping earlier successful rows when later rows fail. Item import calls
  `changeItem`; receipt import calls `recordMovement`. Item import is create-only
  and matches categories by case-insensitive name. Receipt import matches SKU and
  location names case-insensitively, requires `location_id` when names are
  ambiguous, and derives a request key from a frozen page-session ID, row number
  and payload so retrying the same form replays.
- **Rejected:** one all-or-nothing transaction for the file (it would discard valid
  rows), direct bulk inserts (they would bypass permissions, audit events, locking
  and low-stock synchronization), auto-creating missing categories, updating items
  on SKU match, and trusting client-supplied actor/role data.
- **Why:** the requirement explicitly asks to import every valid row and report
  each failure. Reusing the domain services keeps imports, forms and future paths
  on one set of validation, authorization, archive and ledger rules. Per-row
  transactions make a failed row leave no partial write.
- **Trade-offs:** processing is sequential and capped at 1,000 rows, so large files
  may approach serverless time limits. There is no resumable batch history or
  dry-run. A page reload starts a new receipt import session; explicit
  `request_id` values are needed to deduplicate across reloads.
- **Evidence:** 124 default tests and the isolated-schema import DB suite passed.
  The suite committed real item/receipt rows and covered manager/staff denial,
  duplicate SKUs, unknown categories, archived items, ambiguous location names,
  exact balances, per-row continuation, replay with one movement, and no writes
  from structurally invalid files. Anonymous import requests streamed to `/login`.
  Authenticated browser uploads remain pending.
