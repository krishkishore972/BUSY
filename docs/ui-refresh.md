# UI refresh

## Scope and phased plan

Presentation-only work. Preserve routes, authorization, ledger/audit semantics,
CSV contracts, exact quantities and reporting rules. Reuse shadcn/base-nova and
installed Lucide icons; no new dependencies or migrations.

1. Foundation/navigation: neutral background, teal accent, typography, desktop
   sidebar, mobile drawer, role-aware links, active route, account/logout,
   shared page header and loading/empty/error building blocks.
2. Dashboard: metric hierarchy, summaries, chart presentation.
3. Stock: discovery table/filter layout, movement entry and detail/history.
4. Management: item/category/location/assignment/staff forms and timelines.
5. Supporting flows: alerts, CSV uploads/results, login.
6. Quality: mobile, keyboard, contrast, long content and workflow regression checks.

## Phase 1 acceptance checks

- Active users see workspace links; only managers see management links.
  Server authorization remains authoritative.
- Nested pages highlight their parent; `/` highlights only the overview.
- Desktop navigation stays visible; mobile navigation uses a modal drawer with
  native focus containment, Escape dismissal and explicit close control.
- Account name, email, role and existing sign-out flow are available on all
  authenticated routes, not just the home page.
- Alert count errors remain explicitly unavailable, never a fabricated zero.
- Anonymous pages do not show the authenticated shell.
- Skip link targets focusable content. Existing page main landmarks are retained.
- Long navigation/account content is bounded/scrollable.
- No business logic or database changes.

## Implementation

`InventoryNav` reads session and alert count on the server, then passes only
display identity/count and server-rendered page children to `WorkspaceShell`.
The client shell handles pathname highlighting and a native HTML dialog on mobile.
The root Suspense boundary displays workspace loading until authentication is read;
route-level Suspense boundaries still handle page data loading.

Shared `PageHeader` is adopted on overview and stock; `PageState` is adopted for
dashboard loading. Wider adoption is left to the page-specific phases, rather than
redesigning every route in Phase 1.

## Verification

Navigation unit tests cover manager/staff links and nested-route matching.
`pnpm test`: 128 passed, 0 failed. `pnpm lint` and production build/TypeScript
passed. No migrations, data writes, deployment or commit.
Browser checks of mobile drawer focus/escape, authenticated roles, visual spacing,
alert failure state and logout remain required before visual sign-off.

## Phase 2 — dashboard presentation

Implemented:

- Focused overview header with View stock and Import receipts actions. Management
  navigation remains in the sidebar; concise catalogue/staff shortcuts sit below
  reporting instead of pushing the metrics down the page.
- Four metric cards with icons, exact counts and meaningful period labels.
  At/below-reorder is amber only when nonzero. No invented trends or percentages.
- Snapshot time explicitly uses Asia/Kolkata. Reporting queries and clock rules
  are unchanged.
- Category/location tables have distinct headers, aligned exact decimal strings,
  unit labels and bounded horizontal scrolling. Location UUIDs disambiguate sites
  with identical names.
- Each unit chart has matching teal receipt/orange issue legends, grid lines,
  scrollable mobile chart area, current-week label and its exact-value table.
  SVG remains server-rendered with aria-label/desc and no title elements.
- Honest empty stock/activity states preserve all eight week labels.

Acceptance checks: exact quantities are never rounded for presentation; units
remain separate; no mixed-unit grand total; no DB/permissions changes; charts and
tables remain accessible in markup; empty results are not fabricated activity.

Verification: 128 existing tests plus 3 server-rendered UI tests passed. The new
tests run in `pnpm test` via tsx and check exact quantities, duplicate location
identity, separate units, empty periods, legend colours and accessible SVG.
Authenticated desktop/mobile visual review remains pending; no existing browser
session was available. Lint, production build/TypeScript and `git diff --check`
passed. No deployment or commit.

## Phase 3 — stock discovery and item detail

Implemented:

- Search/filter panel with all original GET fields and inline errors. Location
  scope semantics and server-side discovery query are unchanged.
- Stock results panel with count, selected site identity, exact aligned quantities,
  active/archived badges, and at/below-reorder labels for active items in the
  selected scope. Comparison uses scaled BigInt, not floating-point conversion.
- Scrollable table, consistent pagination, useful no-match/loading/error states.
  Export remains unfiltered with its scope explanation visible.
- Item header/status, distinct location balances with UUIDs, ledger immutability
  notice, movement entry card and explicit archived/no-location states.
- Transfer entry groups both endpoint controls and explains the atomic effect.
  Existing request-key, quantity, reason, permission and submission logic is intact.
- Readable movement history entries show exact quantities, UTC timestamps,
  recorders, site UUIDs, both transfer endpoints, and adjustment reasons.
- Audit timeline/notes stay separate from stock history. Shared timeline styling
  also benefits the manager detail page, retaining old/new payloads and escaped
  permanent notes. Both history pagers preserve the other one's current page.

Files: stock pages/form; discovery form; new StockTable, ItemStatus,
LocationBalances, MovementHistory and PaginationNav components; shared timeline
and PageHeader refinements. No query/service/schema changes.

Acceptance checks: all filter inputs remain server-submitted; invalid filters do
not silently broaden results; archived items do not show the movement form;
staff/manager permissions still come from existing guards/services; no edit/delete
controls for immutable records; no rounding; long text and tables have bounded
containers.

Verification: six new server-rendered tests cover exact large-decimal comparison,
zero/equality/archive display, escaped item text, duplicate sites, transfer
endpoints, signed adjustment quantities/reasons, UTC timestamps, independent
pagination, escaped timeline notes and all discovery controls. Lint and production
build/TypeScript passed. Authenticated desktop/mobile visual review and form
interaction checks remain pending. No deployment or commit.

Final regression run: `pnpm test` passed 128 logic tests plus 9 UI tests
(137 total); lint and `git diff --check` passed.

## Phase 4 — manager workspace

Implemented:

- Shared ManagementWorkspace/PageHeader and responsive list/form columns for
  items, categories, locations, assignments and staff creation.
- Item catalogue status tabs, active/archived badges, readable SKU/category rows,
  import/stock actions, empty states and status-preserving pagination.
- Category cards with keyboard-accessible inline edit disclosure; existing create
  and edit actions/validation are unchanged.
- Location cards with descriptions, full UUIDs to distinguish duplicate names,
  UTC creation dates and consistent create-location panel.
- Assignment cards with account status/role, staff email, site UUID and assigning
  manager/date. Unassign remains a link-removal operation; users, sites and
  history are retained. Existing staff/location form choices are unchanged.
- Manager item detail with stock-history link, lifecycle badge, edit form and
  separate audit/notes panel. Archive/restore text explains visibility and movement
  consequences without adding a delete operation or changing the action flow.
- Staff creation integrated into the workspace instead of a full-screen login-like
  layout. An access checklist links to location assignments. Password handling and
  server permission checks remain unchanged.
- Shared retry/error presentation and loading panels; form spacing and headings
  now follow the same hierarchy.

Acceptance checks: manager guards and mutation services are preserved; create/
edit forms retain their field names and inline feedback; item filter remains in
pagination URLs; duplicate locations show distinct UUIDs; archive is reversible
and retains history; staff passwords never enter returned state.

Verification: four new server-rendered tests cover page hierarchy/actions,
responsive columns, location identities/dates/escaped content, item lifecycle
links and error/retry markup. Default suite passed 128 logic + 13 UI tests (141).
Production build/TypeScript passed. Initial lint rejected children props in the
test's createElement fixture; changed that fixture to invoke the pure server
presentation components directly.
The corrected fixture passed all four tests; lint and `git diff --check` then
passed.

Authenticated desktop/mobile review, category disclosure/form interaction,
archive/restore, assignment and staff provisioning browser rechecks remain
pending. No database changes, dependencies, deployment or commit.

## Phase 5 — alerts, CSV and login

Implemented:

- Alert header/actions, visible-count badge, global stock/reorder cards and exact
  quantities with unit labels. Shared dismissal consequences are explicit; the
  empty state does not claim inventory is healthy when alerts were dismissed.
  Staff still cannot see dismissal forms; the existing server checks remain.
- Consistent alert loading/retry presentation and shared pagination.
- Shared native CSV upload field with labelled instructions and 512 KB/1,000-row
  limits. No fake drag-and-drop, preview or upload-progress control.
- Item/receipt imports retain their actions, file field, per-row processing and
  feedback focus. Receipt session ID stays frozen across revalidation. Guidance
  explains reload deduplication limits and permanent receipt writes.
- Shared result panels show created/recorded, already-recorded and failed states
  with icons/text as well as colour. Row numbers, exact quantities, errors, item
  links and escaped filenames remain visible in scrollable tables. Zero-data-row
  results are explicit.
- CSV format guides distinguish example values from existing database records.
  Category choices are bounded/scrollable; an empty category set disables the item
  upload button and explains the prerequisite.
- Responsive login composition with a desktop overview panel, mobile branding,
  larger fields/button and error focus. Session redirects, credential submission,
  password handling and public-registration policy remain unchanged.

Verification: six new server-rendered tests cover exact alert values/UTC time,
mixed item results, recorded/replayed/failed receipt rows, header-only files,
upload labels/limits/pending lock, and login composition. Lint and production
build/TypeScript passed.

Browser check at localhost:3000/login, 912px viewport: one page heading, 44px input
heights, no horizontal overflow and no console errors on load. Blank submission
rendered email/password validation errors and focused email. No credentials were
used and no signed-in flow was exercised.

Authenticated alert dismissal and CSV upload/replay/download checks, desktop
split-login and narrow-mobile review remain pending. No business-service/schema
changes, dependencies, deployment or commit. Next is Phase 6 quality review.

Final regression: `pnpm test` passed 128 logic + 19 UI tests (147 total);
`git diff --check` passed.

## Phase 6 — quality/accessibility/workflow review (partial)

- Login Lighthouse found muted footer text at 4.43:1. Darkened the shared
  light-theme muted token; rerun scores were 100 accessibility/best practices/SEO.
- Added named, keyboard-focusable horizontal data regions and shared link focus
  outlines. Drawer now closes on desktop breakpoint/path changes.
- Browser verified login skip link/tab order and rendered 320px/1440px layouts.
  Anonymous login guards checked on all 11 relevant routes.
- 150 tests passed, lint and production build passed.
- Authenticated visual, keyboard and mutation workflows remain unverified; no
  account/session was available. No actual inventory was changed.
- See `docs/quality-review.md` for findings, evidence, failed QA attempts and the
  remaining sign-off checklist. Phase 6 is not complete.

### Signed-in manager follow-up

Manager read-only navigation/pages, filter/error/empty states, category disclosure,
movement-type field switching and CSV export GET verified. Drawer focus containment,
Escape and focus return passed at 912px. Final Lighthouse audits on the sampled
manager pages scored 100 accessibility/best practices/SEO.

Fixed two observed findings: alert definition-list markup (audit 96 → 100), and
assignment relation-query overlap (read-only DB reproduction one warning → zero
with sequential batches). Same page/permission contracts retained.
152 tests, lint and production build passed. No inventory/alert writes.

Dev hard-navigation fallback stalls and signed-in responsive-frame rendering limits
are documented, not claimed fixed. Narrow-manager viewports, staff-role checks and
permanent-write workflows still await verification. See `docs/quality-review.md`.

### Staff follow-up

Owner switched to staff. Confirmed role-aware navigation, seven direct manager
GET redirects, no adjustment option or alert-dismissal form, receipt-upload access,
actual SKU-search submission, stock export and drawer Escape/focus return.
Sampled reads had no console errors/overflow at 912px; stock audit scored 100.
No permanent submissions or source changes. Staff unassigned-location rejection,
narrow-screen layouts and remaining write workflows are still pending.
