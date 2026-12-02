# UI quality and workflow review — Phase 6

## Status

**Partial.** Anonymous login, manager read-only browser checks, automated
regression, staff read-only role checks and accessibility fixes are verified.
Permanent-write and narrow-screen signed-in workflows are still pending. Do not treat
this report as complete accessibility certification or full end-to-end sign-off.

No real item, movement, assignment, account or alert-dismissal records were
created/changed. No migration, deployment or commit was performed.

## Findings and fixes

| Finding | Evidence | Change | Verification |
| --- | --- | --- | --- |
| Small muted login footer text failed WCAG AA contrast | Lighthouse measured 4.43:1 on #f4f8f8, against 4.5:1 required | Light-theme muted foreground reduced from OKLCH 0.556 to 0.50 | Login Lighthouse accessibility 96 → 100; no remaining reported failures |
| Horizontal data regions lacked an explicit keyboard entry point | Source inspection of stock, dashboard and CSV overflow containers | Added named focusable regions and visible focus outlines | Three rendering regression tests pass; actual signed-in scrolling still pending |
| An open mobile modal could remain open over desktop navigation after resizing | Source inspection: dialog had no desktop breakpoint lifecycle handler | Close drawer when the desktop media query activates and pathname changes | Manager drawer open/focus containment/Escape/focus return verified at 912px; breakpoint resize pending |
| Legacy links had inconsistent keyboard focus indication | Source inspection | Shared visible anchor outline in base CSS | Login skip-link/focus workflow passed; signed-in routes pending |
| Alert unit context was an invalid definition-list child | Signed-in alert Lighthouse accessibility 96; definition-list failure | Moved unit context outside `dl`; retained two proper term/value groups | Regression assertion and rebuilt production alert audit pass, accessibility 100 |
| Assignment relation loading overlapped pg queries | Production server warning; isolated read-only query reproduced one warning | Sequential paged assignment/user/location batches; same ordering/output contract | Two tests; live read returned four rows with zero warnings; rebuilt production route/server log clean |

## Staff follow-up (owner switched account)

Target: existing staff session at localhost:3000, 912px viewport. No credentials
or tokens were extracted and no permanent actions were submitted.

- Overview rendered with Staff role and no management/create-staff links.
- Direct authenticated GETs to `/manager/items`, `/manager/categories`,
  `/manager/locations`, `/manager/assignments`, `/staff/new`,
  `/manager/items/import`, and an existing manager item-detail URL returned
  streamed home redirects, without manager page headings.
- Active stock detail loaded without console errors. Movement types offered only
  Receipt, Issue and Transfer; Adjustment was absent. Permanent-note form remains
  available to staff.
- Location picker showed begumpur, rohini and shadipur. This account cannot
  demonstrate an unassigned-location scenario just from the displayed choices;
  independent assignment reconciliation and rejection of forged writes remain
  browser-test pending. Assignments were not modified.
- Alerts loaded with “Only managers can dismiss alerts” and zero dismissal forms.
- Receipt upload loaded with its labelled file input. No CSV was uploaded.
- Stock discovery rendered 19 default rows. Entering CAB-001 and clicking Apply
  filters performed the GET navigation and returned one row with SKU CAB-001.
- Drawer contained only Overview, Stock & movements and Low-stock alerts (plus
  branding/logout). Escape closed it and returned focus to Open navigation.
- Staff export GET returned HTTP 200 CSV, attachment filename, private/no-store
  caching and 58 physical nonempty lines despite the active SKU filter, confirming
  that export remains unfiltered. No attachment was opened in a spreadsheet.
- Stock, alerts, receipt-upload and item-detail pages had no horizontal overflow
  at 912px and no console errors in the sampled reads.
- Staff filtered-stock Lighthouse: 100 accessibility/best practices/SEO, no
  reported failures. This does not substitute for mutation/authorization tests.

No source changes were needed in this staff pass. The last executed code suite
remains 152 tests passing; documentation-only changes were whitespace-checked.

## Manager follow-up (owner signed in)

Owner supplied a manager session through normal browser login. Read-only checks
used the existing session; no credentials or session tokens were extracted.

- Dashboard: manager links, active Overview link, one page heading, unit-separated
  tables/charts and no page-level horizontal overflow at 912px.
- Drawer at 912px: opening focused its brand link; Shift+Tab wrapped to Sign out
  inside the dialog; Escape closed it and returned focus to Open navigation.
  Sign out was not submitted.
- Loaded `/stock`, `/alerts`, `/manager/items`, `/manager/categories`,
  `/manager/locations`, `/manager/assignments`, `/staff/new`, `/stock/import`,
  `/manager/items/import`, plus an active stock detail and manager item detail.
  Rendered pages had one h1 and no horizontal overflow at 912px.
- Stock read-only filters: default view returned 19 rows; deliberately unmatched
  search showed the empty state; invalid sort showed filter errors instead of
  results; archived view was empty; location scope displayed the full selected
  location identity and retained 19 rows including zero positions.
- Stock detail: nested stock nav active, movement/note forms and histories visible.
  Selecting Transfer exposed two endpoints and atomicity help; Adjustment exposed
  required reason and signed quantity help. Neither form was submitted.
- Manager detail: edit/archive/note forms rendered separately from history.
- Category disclosure: opening revealed its labelled edit form; Enter on summary
  closed it. No changes were submitted.
- Staff fields (name/email/password) and both CSV file fields had associated labels.
- Authenticated export GET: HTTP 200, `text/csv; charset=utf-8`, attachment filename,
  `private, no-store, max-age=0`, nosniff. Header matched the export contract;
  response had 58 physical nonempty lines (header + 57 data lines for this data).
  No spreadsheet-opening or CSV import was performed.

### Signed-in Lighthouse checks

All final checks below reported **100 accessibility, 100 best practices, 100 SEO**,
with no reported audit failures. This is not exhaustive manual accessibility QA.

- Development server: dashboard and item CSV upload.
- Local production build on temporary port 3110: stock discovery, stock detail,
  manager catalogue/detail, categories, locations, assignments, staff creation,
  receipt upload, and alerts (after fixing its definition list).

No hydration/query-overlap errors were seen in the sampled stock detail browser
console. The production server later emitted the assignment warning described
above; that was reproduced separately and fixed rather than ignored.

### Coverage caveats and cleanup

Some dev hard navigations stalled on the workspace fallback. A cache-bypassing
reload recovered several pages; production top-level checks were used for reliable
follow-up and the item detail loaded correctly there. The cause of the dev stalls
was not established. Do not claim it is fixed or production-wide.

A signed-in responsive iframe also remained hidden on its Suspense content; its
zero-height measurements were rejected, not counted as a 320px manager pass.
The temporary iframe was removed. True narrow-mobile/desktop-breakpoint manager
review remains pending.

The temporary production process was stopped. The original dev server was not
stopped; the browser was returned to the signed-in overview on port 3000, verified
rendered after a cache-bypassing reload.

## Browser evidence

Target: local development app at `http://localhost:3000/login`, Chromium.

- Initial Lighthouse: accessibility **96**, best practices **100**, SEO **100**.
  Only reported failure: muted footer colour contrast.
- After the token fix: accessibility **100**, best practices **100**, SEO **100**,
  no reported failures. These scores apply only to this login page.
- Keyboard: first Tab focused Skip to content; Enter focused
  `#workspace-content`; subsequent Tabs reached email, password, sign-in button.
- Login layout rendered in temporary same-origin responsive frames:
  - 320px: visible 36px page heading, approximately 44px inputs, no horizontal
    overflow (scroll width 305px, viewport 320px including scrollbar); desktop
    about panel hidden.
  - 1440px: visible heading/44px inputs, scroll width 1440px; desktop about panel
    displayed.
  - Temporary QA frames were removed afterwards.
- Phase 5 previously checked blank credential submission: inline email/password
  errors and email focus. No credentials were used.
- Responsive checks initially sampled hidden SSR inputs (zero height), which was
  not accepted as rendered-layout evidence. An offscreen animation-frame attempt
  timed out; inspected/cleaned up, then used a visible frame and separate reads
  after rendering for the recorded 320px/1440px results.

Lighthouse is not a screen-reader test. No cross-browser, touch-device,
performance benchmark or real authenticated mobile workflow was performed.

## Anonymous request checks

All checked routes retained their login guards:

`/`, `/stock`, `/alerts`, `/manager/items`, `/manager/categories`,
`/manager/locations`, `/manager/assignments`, `/staff/new`, `/stock/import`,
`/manager/items/import`, `/stock/export`.

Page routes returned HTTP 200 with Next.js streamed login redirects. Export
returned HTTP 307 to `/login`, not a CSV response. This does not prove
staff-vs-manager authorization; default tests cover policy units but authenticated
request/browser checks remain separate.

## Automated verification

- Initial Phase 6 `pnpm test`: **150 passed** (128 logic + 22 UI).
- Manager follow-up `pnpm test`: **152 passed** (130 logic + 22 UI).
- `pnpm lint`: passed.
- `pnpm build`: passed, including Prisma generation and TypeScript compilation.
- The added UI tests verify named/focusable stock, weekly-chart/table and CSV
  result overflow regions.
- No live database suite was rerun in this presentation-only phase.
  Follow-up did perform read-only live assignment queries to reproduce/verify
  the pg warning; no synthetic or permanent records were written.

## Remaining sign-off checklist

Use dedicated test accounts and test data. Ask before permanent mutations to real
inventory. Browser reads alone must not claim these workflows passed.

### Read-only authenticated review

- [x] Manager login: overview, sidebar links, active nested routes/count at 912px.
- [x] Staff login: management links absent and seven direct manager GETs redirected.
- [x] Drawer at 912px: open/Escape, focus containment/return.
  Manager containment was tested; staff link set/Escape/focus return also checked.
- [ ] Short viewport scrolling and desktop-breakpoint resize while open.
- [ ] Dashboard: exact units/quantities, tables/charts scroll by keyboard and no
  hydration/console errors.
- [x] Stock default/empty search/invalid sort/archived-empty/location-scope views.
- [x] Staff SKU search submitted through the actual form and returned one match.
- [ ] Remaining filter combinations, multi-page catalogue navigation and quantities
  independently reconciled against fixtures.
- [ ] Item detail: location UUIDs, history/notes, independent pagination,
  archived-item movement block.
- [ ] Manager pages: category disclosure, item statuses, long text, duplicate
  site names, account status and responsive forms.
- [x] Authenticated CSV export GET, expected headers and 57 data lines.
  Verified for manager and staff; active filters do not limit the export.
- [ ] Actual browser attachment download/spreadsheet opening and row reconciliation.

### Mutating test-data workflows (approval/test data required)

- [ ] Create/edit/archive/restore item; verify old/new values and immutable history.
- [ ] Provision staff, assign/unassign sites; verify current permissions.
- [ ] Receipt → transfer → issue, inspect exact balances/history.
- [ ] Notes remain saved after reload and have no edit/delete controls.
- [ ] CSV mixed valid/invalid rows, archived rejection and staff site restrictions.
- [ ] Retry receipts on the same page; confirm no duplicate movement.
- [ ] Alert shared dismissal persists, recovery resolves, later drop reopens.
- [ ] Logout invalidates session and protected pages cannot be reused.

## Go/no-go

Proceed with authenticated QA, not release sign-off. Presentation code and
automated checks pass; production deployment and submission readiness are
separate work.
