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
