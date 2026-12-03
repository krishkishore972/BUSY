# Plan

## Submission document

- Completed `SUBMISSION.md` with the owner's repository/live URLs, confirmed
  dedicated reviewer accounts, stack, all ten implemented goals, verification
  evidence, remaining gaps and next-work priorities.
- Owner reported completing the assessment within 12 hours and authorised removal
  of the unrelated pasted message from the submission template.
- Live login page was reachable; no live write regression was performed.
  Documentation completion does not establish release sign-off.
- No application changes, deployment, commit or push in this task.

## Phase 6 — staff read-only follow-up

- Owner switched to staff. Confirmed no manager links, seven direct manager-page
  redirects, no adjustments/dismissal forms, stock/note/receipt-upload access,
  real SKU search, unfiltered export and drawer Escape/focus return.
- Sampled reads had no console errors/overflow at 912px. Staff stock audit scored
  100 accessibility/best practices/SEO. No source or inventory changes.
- Last code verification remains 152 tests, lint and build passing.
- Pending: narrow-screen/breakpoint review, unassigned-location and permanent-write
  test-data workflows. Full evidence/checklist: `docs/quality-review.md`.

## Phase 6 — signed-in manager follow-up

- Owner logged in; completed read-only manager page/navigation, filter/error/empty,
  drawer focus/Escape, category disclosure, movement-type UI and CSV export checks.
- Rebuilt production checks isolated development loading-shell stalls. All sampled
  final audits reported 100 accessibility/best practices/SEO.
- Fixed invalid alert definition-list child and assignment pg relation-query
  overlap (reproduced read-only, then verified zero warnings).
- 152 tests, lint/build passed. No records changed; temporary QA server stopped;
  browser returned to the existing port-3000 manager overview.
- Still pending: staff-role checks, narrow/desktop-breakpoint manager layouts,
  durable write workflows and attachment/spreadsheet review. Dev stalls remain
  an unconfirmed-cause limitation. See `docs/quality-review.md`.

## UI refresh — Phase 6 quality review (partial)

- Fixed a measured login contrast failure; Lighthouse login accessibility improved
  96 → 100. Best practices/SEO 100. Added scroll-region keyboard entry/focus and
  drawer desktop-breakpoint cleanup.
- Login skip-link/tab sequence and rendered 320px/1440px layouts checked.
  Anonymous guards passed for 11 routes.
- 150 tests, lint and production build/TypeScript passed. Authenticated QA is
  blocked on signing into dedicated test accounts; permanent mutation tests need
  test data/approval. No data changes or deployment.
- Full remaining checklist and honest go/no-go: `docs/quality-review.md`.
  Do not mark the refresh fully signed off yet.

## UI refresh — Phase 5 alerts/CSV/login

- Styled global alert cards/count/empty state, shared dismissal explanation,
  pagination and retry feedback. Existing episode semantics are unchanged.
- Added reusable CSV upload/results presentation; preserved per-row outcomes,
  exact quantities, receipt session/replay keys and actions.
- Styled login layout/fields and focusable errors without changing authentication.
- Six new rendering tests, lint and production build/TypeScript passed.
  Final default suite: 147 passed (128 logic + 19 UI); diff whitespace check passed.
  Browser-checked anonymous login at 912px: no overflow/errors, blank-input
  validation and email focus verified. No authenticated action performed.
- Signed-in alert/import browser checks and mobile/desktop visual review remain
  pending. No database changes, deployment or commit.
- Next: Phase 6 quality, accessibility, responsive and workflow review.

## UI refresh — Phase 4 manager workspace

- Added shared management header/columns; styled item catalogue/status navigation,
  category create/edit, location list/create, staff-location assignments, manager
  item detail/lifecycle and staff provisioning.
- Standardised empty/loading/error/pagination presentation while preserving server
  guards, field contracts, password handling and mutation services.
- Four new rendering tests passed; default suite now passes 141 tests. Production
  build/TypeScript passed. A test-fixture lint issue was corrected.
- Authenticated responsive/form browser rechecks remain pending. No data/schema
  changes, deployment or commit. See `docs/ui-refresh.md`.
- Next after review: Phase 5 alerts, CSV and login presentation.

## UI refresh — Phase 3 stock discovery/detail

- Restyled filters/results with scoped stock labels, exact numeric alignment,
  lifecycle badges, clearer CSV actions and reusable pagination.
- Restyled item location balances, movement form, transfer endpoints and movement
  history. Audit events/notes remain separate with explicit old/new payloads.
- Preserved server-side query/authorization logic and request-key handling.
  Six new rendering tests, lint and production build/TypeScript passed. Final
  default suite: 137 tests passed (128 logic + 9 UI).
- Signed-in desktop/mobile review and submission interactions remain pending.
  No database changes, deployment or commit. See `docs/ui-refresh.md`.
- Next after review: Phase 4 manager workspace.

## UI refresh — Phase 2 dashboard

- Restyled dashboard cards, reporting metadata, unit-separated stock tables,
  chart legends/grid lines and exact-value tables. Simplified page actions and
  moved management shortcuts below the report; all tools remain in navigation.
- No reporting query, permission, schema or inventory mutation changes.
- 128 existing tests plus three server-rendered UI tests passed; new UI tests are
  included in the default test command. Authenticated mobile/desktop visual review
  remains pending. See `docs/ui-refresh.md`.
- Next after review: Phase 3 stock discovery and detail presentation.

## UI refresh — Phase 1 foundation/navigation

- Implemented neutral/teal theme, corrected the sans font token, desktop sidebar,
  native-modal mobile drawer, active route highlighting, manager navigation,
  account/logout controls and skip link. Existing page routes/guards are preserved.
- Added shared page-header and page-state components; adopted headers on overview
  and stock, plus dashboard loading and generic error presentation.
- 128 unit tests, lint and production build/TypeScript passed. Authenticated
  desktop/mobile visual and keyboard review remain pending before Phase 1 sign-off.
- No schema/business-rule changes, deployment or commit. See `docs/ui-refresh.md`.
- Next phase after review: dashboard presentation (not reporting logic).

## Stock-detail pg overlap warning

- Replaced movement-history multi-relation `include` with explicit sequential
  movement, recorder and location batches in `lib/stock/read-history.ts`.
  Pagination, ordering and the repeatable-read snapshot remain unchanged.
- Two regression tests check non-overlap, relation mapping (including duplicate
  location names and transfers), and empty history. All 126 unit tests and the
  production build passed. Authenticated browser warning recheck remains pending.

## Current step — CSV import and export implemented (requirement 7)

- Implemented all three requirement 7 slices: manager item CSV import at
  `/manager/items/import`, active-user bulk receipt import at `/stock/import`, and
  the existing stock export at `/stock/export`.
- Imports parse RFC 4180-style CSV with a 512 KB/1,000-row limit, return row-numbered
  results, and continue after failed rows. Each row uses the existing `changeItem`
  or `recordMovement` service, so validation, permissions, archive checks, audit
  events and ledger rules are shared with the forms.
- Item import never updates existing SKUs. Receipt import resolves ambiguous
  location names with `location_id` and replays retries of the same form session
  instead of duplicating receipts.
- 124 default tests, lint, TypeScript, production build, the isolated-schema import
  DB suite and the rollback-only export DB suite passed. Anonymous production-mode
  requests to both import pages and the export streamed a login redirect.
- Authenticated browser upload/download, spreadsheet opening, deployment and commit
  remain pending.

## CSV stock export — implemented (requirement 7, first slice)

## Inventory dashboard — implemented (requirement 8)

- Owner approved Asia/Kolkata time, Monday weeks, active-only stock/low metrics,
  dismissed alerts included in true low stock, archived activity, eight weeks and
  exact-unit-separated stock/charts. Documented acceptance in `docs/dashboard.md`
  before coding.
- Replaced the protected home content with a dashboard while preserving identity,
  logout, stock navigation and manager tools. Added IST reporting-window SQL, five
  sequential repeatable-read report queries, exact-string aggregation, cards,
  category/location tables and server SVG charts per unit. No schema, migration or
  dependency.
- 110 default tests, lint, production build/TypeScript and the rollback-only
  dashboard DB suite passed. The DB suite used a non-UTC session and fixed clocks
  for IST midnight/Sunday/Monday/year boundaries, transfer/distinct-item counting,
  dismissal/archive semantics, mixed units, zero weeks and precision; all synthetic
  rows were verified absent after rollback.
- Anonymous production-mode `/`, `/login` and `/alerts` checks showed the guarded
  login flow and no dashboard data. Authenticated browser review, live deployment
  and large-data performance measurement remain pending. No real inventory changed.
- Owner's signed-in browser then reported an SVG `<title>` hydration mismatch.
  React 19 hoists title metadata; the chart now uses `aria-label`/`desc` and its
  exact table. Tests, lint and build passed again after the fix.
- No commit or deployment. Next: owner rechecks the signed-in dashboard; the CSV
  stock export is now implemented, with item/receipt imports remaining.

## Persistent low-stock alerts — implemented (requirement 10)

- Owner approved excluding archived items, shared dismissal, immediate reorder
  reevaluation and fresh restore episodes. Documented acceptance before coding in
  `docs/low-stock-alerts.md`.
- Added LowStockEpisode model/migration, global stock/lifecycle helpers, transactional
  hooks in item/movement services, manager dismissal service/action/form, paged
  `/alerts`, and shared root-navigation count with honest error state.
- 104 isolated tests, lint/build/TypeScript and anonymous alert HTTP checks passed.
  New isolated-schema alert suite passed twice; stock concurrency suite also
  passed with new hooks. Test schemas removed, no test inventory retained.
- After explicit **Apply migration now** approval and continuation, applied the
  sole pending migration and regenerated client. All seven migrations applied,
  schema diff clean; metadata/backfill checks found 13 low/13 matching episodes.
  Existing Item/StockMovement records were not modified.
- Post-migration rollback-only item/history/catalogue/discovery suites passed.
- Authenticated browser badge/dismiss/reload/recovery checks remain manual, and
  production app code is not deployed by the assistant. Restart dev server; avoid
  production mutations on old app versions until updated episode hooks are deployed.
- No commit or deployment. The dashboard and CSV import/export were implemented
  next; all ten functional goals now have an implementation, with authenticated
  browser checks, deployment and submission remaining.

## Demo catalogue — approved and added

- Owner requested dummy categories/items and explicitly approved the configured
  database write. Added add-only fixtures/script and three isolated tests.
- 95 default tests, lint and production build/TypeScript passed before execution.
- First seed created 4 Demo categories and 12 DEMO- items with creation history;
  second seed created nothing and skipped all fixtures.
- Read-only verification confirmed persisted items/categories, one manager-
  attributed CREATED event per item, and no new stock movements. Existing records
  left alone. Demo data intentionally retained; no accounts/locations/migration.
- No deployment or commit. Next: refresh `/stock`, search Demo and try the existing
  filters; choose a separate required feature when ready.

## Current step — requirement 6 server-side item discovery

- Owner requested implementation and explicitly chose location-specific stock/
  sorting/low-stock semantics, including zero-stock items. Documented criteria
  before coding in `docs/item-discovery.md`.
- Expanded shared `/stock` with name/SKU search, category/location/status/low-stock
  filters, name/on-hand/reorder sorting in both directions and bounded pages/counts.
  All catalogue/ledger processing is in PostgreSQL; manager page links to this view.
- 92 isolated tests, rollback-only discovery DB suite (twice), lint/build/TypeScript
  and anonymous HTTP access checks passed. Exact scopes, literal characters,
  numeric sorting, zero/equality, combinations and stable totals/pages verified.
- No schema migration/dependency, retained fixtures, production settings change,
  deployment or commit. Authenticated filter/pagination/back-forward checks remain
  manual. Next: owner verifies discovery; then choose the next required slice
  (global low-stock alerts, dashboard or CSV).

## Current step — staff notes and shared item timeline

- Owner reports stock workflows verified with both roles and requested notes.
- Documented behavior/acceptance in `docs/item-history.md` before implementation.
  Added note schema/state/submission/service/action and shared timeline/form;
  integrated stock and manager detail with separate audit/movement pagination.
- Active staff/managers can add permanent notes, including to archived items.
  Server derives actor/time; event UUID prevents duplicate retries. No migration.
- All 85 isolated tests, expanded rollback-only item-history suite, prior item
  lifecycle suite, lint/build/TypeScript and anonymous access HTTP checks passed.
  Synthetic notes/users/items rolled back and absence checked; real data unchanged.
- Implementation/database criteria met. Authenticated note submit -> reload ->
  view as the other role remains an owner/browser check, not claimed complete.
  No deployment or commit. Next: verify notes, then implement server-side item
  search/filter/sort requirements as the next separate slice.

## Stock-detail pg warning fix

- Reported pg's concurrent client.query deprecation surfaced at the Suspense
  boundary. Root source was Promise.all over three balance queries on one
  transaction connection, not the page's Suspense component.
- Replaced with sequential awaits and added a non-overlap/balance regression.
- 77 tests, lint, build/TypeScript and isolated-schema stock DB/concurrency suite
  passed. No migration, production data change or deployment. Next: reload stock
  detail and confirm the warning is gone in the owner's authenticated workflow.

## Stock ledger migration — owner approved and applied

- Owner replied “migrate” to the configured-database confirmation request.
- Reviewed the additive migration and confirmed only
  `20261201000100_stock_ledger` was pending, then ran migrate deploy and generate.
- All six migrations applied; Prisma schema diff reports no difference.
- Read-only catalogue assertions passed for the table, both enabled triggers,
  both CHECK constraints, five restrictive FKs and unique requestId index.
- No inventory records inserted/modified, no application deployment or commit.
  Application code was unchanged; prior isolated-schema concurrency evidence
  remains recorded below. Authenticated browser testing is still pending.
- Next: restart dev server to clear cached Prisma Client and verify authenticated
  receive -> transfer -> issue -> adjustment -> inspect history.

## Current step — stock ledger implementation

- Implemented approved receipts/issues/transfers/adjustments design after recording
  scope/acceptance in `docs/stock-ledger.md`. Added model/migration, SQL immutability/
  payload/FK protections, shared record service, exact ledger balances and UI.
- `/stock` is available to active users; `/stock/[id]` shows per-location balances,
  permitted movement form and immutable paged history. Item management remains
  manager-only and links to the new view.
- 76 default tests, lint, production build/TypeScript and anonymous HTTP checks
  passed. The stock DB suite passed twice (expanded second run), with real commits,
  concurrent overspending/replay races, waited-on archive/assignment tests, atomic
  rollback, exact sums and SQL mutation rejection in isolated synthetic schemas.
- Only test-owned schemas were removed; public tables/real inventory were not
  migrated or changed. No deployment, commit or authenticated browser test.
- App migration is intentionally pending confirmation of target database. Next:
  approve/apply `20261201000100_stock_ledger`, restart/redeploy generated client,
  then verify receive -> transfer -> issue -> adjustment -> history using both roles.
- No elapsed-time estimate was tracked for this slice; do not fabricate it.
  CSV/full discovery/alerts/dashboard/notes remain separate required slices.

## Approved next-step movement rules

- Owner reports create/edit/archive/restore/reload/history now working; this is
  owner verification, not an assistant-run authenticated browser test.
- Owner approved staff assignment to both transfer endpoints and blocking
  negative location balances for issues/adjustments, including manager actions.
  Recorded Decision 20 and the proposed movement schema policy.
- Documentation only in this step; no ledger implementation, migration or tests
  executed. Next: design the smallest append-only ledger slice with transaction/
  concurrency and permission acceptance checks before coding.

## Item creation failure investigation

- Owner reported generic save feedback despite HTTP 200. Re-ran rollback-only
  item suite successfully; this does not establish the browser action succeeds.
- Added blank-category regression and sanitized server diagnostics for unexpected
  failures. Root cause remains unknown until the server classification is captured.
  No migration, data edits, or production configuration changes.

## Current step — manager item management

- Owner requested create/edit of all item fields and archive/restore, with atomic
  history. Documented scope/acceptance before implementation in `docs/items.md`.
- Added manager-only list/status pagination, create/edit/category selection,
  lifecycle controls and paginated item audit timeline. Shared server mutation
  layer validates exact decimals, locks actor/item, and writes events atomically.
- Repeated lifecycle actions and unchanged saves produce no duplicate events.
  SKU conflicts include archived items. No migration or item deletion needed.
- 67 isolated tests, new rollback-only item suite, existing history/catalog/location suites,
  lint, production build/TypeScript and anonymous HTTP protection checks passed.
  Synthetic records rolled back and absence checked.
- Corrected Node strip-only constructor syntax and a Prisma test-double type error
  caught by first verification runs. Recorded details in docs/ai-prompts.md.
- Authenticated browser checks and concurrent HTTP load remain unverified. No
  deployment or commit performed; no existing data or production settings changed.
- Next smallest task: owner verifies create/edit/archive/restore/reload/timeline.
  Then design the append-only stock ledger and resolve movement permission/
  negative-stock rules before implementation; staff notes can be a separate slice.

## Current step — immutable ItemEvent foundation

- Owner approved ItemEvent table for creation, field changes, archive/restore,
  notes, actor/time/old-new values, and immutable history.
- Documented event shape and acceptance checks before coding in
  `docs/item-history.md`. Added Prisma enum/model/relations and an additive SQL
  migration with shape CHECK, restrictive FKs, indexes, and mutation-rejection
  triggers (UPDATE, DELETE, TRUNCATE).
- Applied migration and regenerated client. History-specific rollback-only DB
  suite passed; 59 default tests and prior catalog/location database suites passed.
  Lint, production build/TypeScript, migration status, and schema diff passed.
- Synthetic events/items/categories/users rolled back and absence checked; no
  existing records changed. No Item UI/API or automatic audit-writing implied.
- Table-foundation exit criteria met; next implement Item creation and its CREATED
  event in one transaction, followed by edit/archive/restore and note workflows.

## Build fix — generate Prisma Client before Next.js

- Owner reported a build failing to resolve the git-ignored generated client.
- Updated `package.json` build script to run `prisma generate --config
  prisma7.config.ts` before `next build`, preserving the existing generator output.
- No import-path change, database migration, or data operation required.
- Verification: the updated `pnpm build` script passed Prisma generation and Next.js
  compilation/TypeScript before this next schema task.

Answer each of these, in your own words.

- How did you break the work into sessions?
- What order did you build in, and why that order?
- What did you estimate versus what it actually took?
- What did you cut when you ran short?

## Current step — User contract

- Start the database design with users because later movements and audit records
  need stable actor identifiers.
- Add the `Role` enum and `User` fields, including enabled-by-default `isActive`.
- Regenerate Prisma contract artifacts locally; do not apply database changes.
- Authentication library, password hashing, sessions, location assignments, and
  other inventory models remain pending. Account requirements are not complete.
- No reliable actual duration recorded for this step; do not invent one.
- Verification: `pnpm contract:emit`, `pnpm exec tsc --noEmit`, and
  `git diff --check` passed. No database connection or database behavior tests
  were performed. Contract emission reported that optional Prisma agent skills
  are not synced; no skill synchronization was performed.

## Follow-up — remove Prisma 8

- Owner requested removal of Prisma ORM v8 after discussing Better Auth adapter
  compatibility.
- Remove Prisma 8 dependencies, configuration, runtime client, generated artifacts,
  onboarding guide, and contract emission script.
- Preserve the User design in `docs/schema.md`. Keep PostgreSQL, `.env`, `pg`,
  and `dotenv`; do not connect to, reset, or modify the database.
- Replacement ORM/database integration and authentication remain pending.
- Verification after removal: TypeScript (`pnpm exec tsc --noEmit`), ESLint
  (`pnpm lint`), and `git diff --check` passed; the lockfile contains no Prisma
  references. No database operations or production build were run.
- pnpm also pruned a locally installed `better-auth` package that was not declared
  in the current `package.json`. Its earlier terminal installation is not reflected
  in this workspace manifest; reinstall deliberately when resuming authentication.

## Current step — restore User model with Prisma 7

- The owner installed Prisma 7.10.1, its client/PostgreSQL adapter, and Better Auth.
- Recreate the same User fields and Role enum in `prisma/schema.prisma`, translating
  UUID generation, native types, and updated timestamps into Prisma 7 syntax.
- Keep the existing generator/output and `prisma7.config.ts` configuration.
- Validate and generate locally; do not connect to or migrate the database.
- Authentication remains incomplete: `app/lib/auth.ts` references an undefined
  `prisma` variable, and Better Auth's credential/session schema is still pending.
- Verification: Prisma validation and client generation passed with
  `--config prisma7.config.ts`; `git diff --check` passed. TypeScript failed on
  existing integration issues: undefined `prisma` in `app/lib/auth.ts` and an
  unresolved `../generated/prisma/client` import in `app/lib/prisma.ts`. The
  configured generator writes to the application-root `generated/prisma` folder,
  not `app/generated/prisma`. These files were not modified in this schema step.

## Current step — migrate Better Auth schema

- Owner requested migration after generating Better Auth models and fixing client
  imports. Inspected database schema read-only: only migration metadata existed.
- Preserved the already-applied empty `0_init`; created and applied the new
  transactional `20261128000100_better_auth` migration and PostgreSQL migration lock.
- Corrected session/account user foreign keys to native UUID, removed redundant
  User.passwordHash, and configured Better Auth to generate UUIDs.
- Verification passed: migration deploy, client generation, migration status,
  live-database/schema diff (no differences), TypeScript, and ESLint.
- No database reset, inventory data deletion, sign-up/login test, or production
  build was performed. Active-user and inventory authorization checks remain pending.

## Current step — login and logout

- Documented the flow and acceptance checks in `docs/authentication.md` before
  implementation.
- Added `/login`, protected `/`, logout, loading/error feedback, a fresh active-user
  server lookup, and rejection of inactive users at session creation.
- Reused Better Auth and Prisma; fixed the duplicate auth-client initialization
  and localhost URL fallback, added server-only guards and development client reuse.
- Disabled public registration pending controlled account provisioning.
- Added Node built-in endpoint tests with isolated memory storage: five passed.
- TypeScript, ESLint, and production build passed. HTTP smoke checks confirmed
  login rendering and anonymous redirection without protected content.
- No production/database records were created, removed, or edited. Live PostgreSQL
  login/logout, browser interactions, and deactivation during an existing live
  session remain unverified. Full role authorization remains outside this slice.
- Next smallest task: agree on controlled account provisioning and test both roles
  against PostgreSQL, then build manager/staff authorization helpers.
- Actual duration was not reliably recorded; no estimate-versus-actual claimed.

## Follow-up — shadcn/ui components

- Owner requested shadcn/ui instead of the custom button component.
- Reused the existing `base-nova` Button and theme; added Input, Label, and Card
  through the installed shadcn CLI. Preserved the owner's component configuration.
- Removed `app/logout-button.tsx`; logout is now a form in `app/logout-form.tsx`
  composed from the shared shadcn Button. Login and error retry use that Button too.
- Preserved pending/error handling, input labels/autocomplete, and auth behavior.
- TypeScript, ESLint, all five auth endpoint tests, and production build passed.
- Browser interaction/visual checks were not run for this UI change. Live database
  login verification remains pending. No schema or database changes.

## Follow-up — Zod validation

- Reused installed Zod; added a shared login schema and inferred `LoginInput`.
- Integrated schema parsing into login submission and Better Auth's before hook,
  with field errors, accessible associations, and first-invalid-field focus.
- Email is trimmed/lowercased; passwords are preserved exactly. Invalid direct
  requests fail without a session; registration password rules are not imposed.
- Added three schema tests and two endpoint tests. All ten tests passed, along
  with lint, TypeScript, production build, and whitespace checks.
- Fixed an initial hook implementation that mutated ctx.body without returning
  Better Auth's required context override; normalization tests caught the bug.
- No database changes. Browser-level validation/focus interactions and live
  authenticated PostgreSQL checks remain unverified.

## Follow-up — shadcn Next.js form pattern

- Owner supplied the form example and https://ui.shadcn.com/docs/forms/next.
- Refactored login to `next/form`, React `useActionState`, shadcn Field/Error/
  Spinner, and a footer submit button. Installed Field/Spinner and their Separator
  dependency without overwriting existing primitives.
- Followed the guide's real Server Action pattern, calling Better Auth server API
  with `nextCookies` integration. Kept testable state handling separate.
- Return only email/errors/success; never retain passwords in action state.
- All 14 tests, lint, and production build (including TypeScript) passed.
- Browser verified empty submission, spinner/disabled state, field errors,
  accessibility attributes, and email focus. No database records modified.
- Successful PostgreSQL/browser login and session-cookie propagation remain pending
  an authorized account. Verify Server Action abuse protection before release.

## Current step — manager-only account creation

- Owner approved manager-only staff provisioning and a one-time first-manager
  script after discussing the first-account bootstrap problem.
- Documented endpoint inputs/outputs, permissions, edge cases, and acceptance
  checks in `docs/account-provisioning.md` before implementation.
- Added strict Zod account/bootstrap validation, current-role/session checks,
  same-origin JSON enforcement, transactional Better Auth creation, and duplicate/
  bootstrap guards. Public signup remains disabled; no staff-creation UI.
- Added `pnpm bootstrap:manager` and sanitized environment placeholders; added tsx
  for script execution. Did not edit `.env` or create real accounts.
- Verification: 23 tests passed; TypeScript, lint, and production build passed.
  Bootstrap with deliberately empty credential environment values correctly
  refused before database access. No schema migration needed.
- Live PostgreSQL creation, transaction rollback, concurrent provisioning, and
  preservation of a real manager session remain unverified.
- Next: owner sets private bootstrap variables and runs the manual command, then
  verifies manager login and staff creation against PostgreSQL.

## Bootstrap debugging — missing auth-model IDs

- Owner reported bootstrap failure with an SSL warning and sanitized generic error.
- Read-only checks confirmed database access, no schema drift, unused manager email,
  successful Better Auth initialization, lookup, and hashing.
- Rollback-only synthetic reproduction revealed `PrismaClientValidationError`:
  Account.id was missing. Added UUID v7 Prisma defaults for Account/Session/
  Verification and regenerated the client; database schema diff remained empty.
- Live rollback-only verification passed manager/staff creation, credentials,
  no provisioning sessions, sign-in/session creation, and Verification ID default.
  Confirmed zero remaining diagnostic records; did not retry real credentials.
- All 24 automated tests, lint, build/TypeScript, and schema-diff checks passed.
- Next: owner reruns bootstrap and signs in. HTTP/browser and concurrency
  provisioning checks remain pending.

## Current step — manager-only Create staff page

- Owner reported successful manager login and approved the page/workflow slice.
- Documented acceptance checks before coding. Added `/staff/new` page, shadcn
  form, typed password-free state, and Server Action using the existing provisioner.
- Added manager home navigation and shared staff-creation permission policy.
  Both the action and endpoint reload current actor status/role; stale form access
  alone does not authorize creation.
- Added five form-state tests and one isolated Better Auth workflow test.
- All 30 tests, lint, and production build/TypeScript passed. Production HTTP
  smoke check confirmed anonymous page redirect and no exposed staff form.
- Verified creation, duplicate rejection, staff login/denial, manager-session
  preservation, and disabled public signup in isolated memory—not live PostgreSQL.
- No real accounts created, existing records changed, or schema migration.
- Authenticated browser form/live action verification remains pending. Next:
  owner uses Create staff from the manager home page, then verifies staff login
  and duplicate feedback before starting location/assignment models.

## Design step — full inventory database map

- Owner reported that creating a staff account works, then requested all possible
  tables/columns, relationships, and an explanation of the database design.
- Updated `docs/schema.md` with the four actual auth tables, seven proposed core
  inventory tables, optional CSV history entities, ER diagram, constraints,
  derived stock/alert lifecycle, transaction boundaries, indexes, and risks.
- Clearly marked proposals versus existing schema and listed unresolved material
  decisions. No Prisma models, application code, migrations, or data changed.
- No application test run needed for the documentation-only task. Next smallest
  step: review location/assignment fields and uniqueness before implementing them.

## Current step — Location and LocationAssignment tables

- Owner approved these two entities only. Added Prisma models, named User
  relations, UUID/timestamp defaults, composite assignment PK, and indexes.
- Generated/reviewed an additive SQL diff, added non-blank name CHECK and
  restrictive FKs, then applied `20261129000100_locations_and_assignments`.
  Regenerated Prisma Client. No reset, bootstrap, or existing data modification.
- Left location names non-unique because uniqueness remains undecided; did not
  add APIs/UI or claim foreign keys enforce actor/assignee roles.
- Added explicit `pnpm test:db:locations` rollback-only PostgreSQL coverage.
- The first test run hit its own duplicate-PK setup before the intended invalid
  assignedById FK check. Corrected the synthetic key combination, then the test
  passed. No production code change was required for that test-data mistake.
- Verification passed: 30 existing tests, one live constraint/many-to-many test,
  live Prisma schema diff, lint, and production build/TypeScript.
- Synthetic users/locations were rolled back; absence was checked after the
  successful test. Existing manager/staff accounts remained untouched.
- Exit criteria for database foundation are met. Full location-management feature
  is not complete until server authorization, APIs/UI, and workflow tests exist.
- Next smallest task: manager-only location creation with Zod and existing form
  conventions, then staff assignment/unassignment.

## Current step — manager Locations page and create form

- Documented scope/acceptance checks in `docs/locations.md` before coding.
- Added `/manager/locations` list/create page, manager home navigation, shadcn
  textarea form with Zod/useActionState/Server Action, revalidation and route errors.
- Reused the existing table. Creator is derived from the current manager session;
  actions and queries guard permissions server-side. Extracted generic manager
  policy and retained staff-policy aliases to preserve existing callers.
- Server listing uses 20-per-page pagination and a consistent count/row snapshot.
- All 42 tests passed; live rollback-only location DB test passed with creation,
  creator-spoof rejection, stored ordered reads, and existing constraint coverage.
  Lint, production build/TypeScript, and anonymous production HTTP checks passed.
- No migration, persistent test locations/users, or existing-record changes.
- Authenticated browser create/refresh and direct staff-page navigation remain
  manual checks. Assignment management and location edit/delete are not included.
- Next smallest step: owner verifies location creation and reload as a manager;
  then implement staff assignment/unassignment against these locations.

## Current step — manager assignment screen

- Owner verified location create/reload and approved staff assignment/unassignment.
- Documented acceptance checks before coding. Added manager-only
  `/manager/assignments`, home navigation, staff/location selectors, list pagination,
  safe duplicate feedback, and per-row Unassign.
- Added shared Zod/state/submission helpers and transaction service, with current
  active-manager checks, ordered row locks, STAFF validation for new links, and
  session-derived assigner. Removal never deletes users/locations; repeated removal
  is safe. No role-change/account-activation feature or schema migration.
- All 51 tests passed; expanded rollback-only PostgreSQL suite passed real assign/
  unassign, role/stale-selection checks, duplicate handling, and record retention.
  Lint, production build/TypeScript, and anonymous production HTTP checks passed.
- No persistent test users, locations, or assignments remain. Existing data intact.
- Authenticated browser assignment/pending/refresh/reload checks and concurrent
  HTTP load remain unverified. Pickers are minimal-field but not paged yet.
- Next: owner verifies assign/reload/unassign as a manager, then proceed to category/
  item design. Movement operations must later enforce assignments.

## Current step — Category and Item tables

- Owner requested both tables and migration, then explicitly approved case-
  insensitive SKU/category-name uniqueness and non-negative Decimal(18,3) reorder.
- Added Prisma models/User relations and applied reviewed additive migration
  `20261130000100_categories_and_items`, including expression unique indexes,
  non-blank/value CHECKs, and restrictive FKs. Regenerated Prisma Client.
- Added explicit `pnpm test:db:catalog` rollback-only checks for insert/update
  duplicates, exact decimal/zero/negative/NaN/overflow, foreign keys/restricted
  deletion, archive/restore identity, and SKU uniqueness while archived.
- All catalog DB checks, 51 existing tests, lint, and production build/TypeScript
  passed. Prisma schema diff reports no differences; SQL-only semantics are also
  directly checked by database tests.
- No existing tables/data reset or modified; synthetic test users/categories/items
  rolled back and absence verified. No optional stretch features introduced.
- Database-foundation exit criteria met. Catalog feature is not complete: manager
  APIs/UI, input validation, immutable item events/notes, and workflow tests remain.
- Next smallest task: category manager create/list/edit; design ItemEvent before
  enabling item mutations so required audit history is never skipped.

## Current step — category management

- Owner approved category list/create/edit with shadcn/Zod/Server Actions,
  manager checks, session-derived creator, duplicate errors, and tests.
- Documented acceptance criteria before implementation in `docs/categories.md`.
- Added `/manager/categories`, home link, reusable create/edit form, guarded data
  query, transaction service, safe state/errors, and revalidation. No migration.
- Extracted shared page-of-20 helper while retaining existing location aliases.
- All 59 isolated tests, lint, and production build/TypeScript passed. The first
  build exposed unknown parsed edit-ID typing; added explicit string narrowing.
- Both catalog and location rollback-only PostgreSQL suites passed; category
  checks include real creation/rename, duplicates, stale/unauthorized attempts,
  retained original creator, and preserved item category references.
- Anonymous production HTTP normal/invalid-page checks passed without exposing
  category records/forms. Synthetic data rolled back; no existing data modified.
- Authenticated browser create/edit/refresh/reload and concurrent HTTP load remain
  manual checks. No category deletion or item operations.
- Next: owner verifies category create/edit/reload, then design/implement immutable
  ItemEvent before exposing item creation/edit/archive/restore.
