# Inventory & Stock Control — Submission

## Links

- **Public repository:** https://github.com/krishkishore972/BUSY
- **Live application:** https://busy-in.vercel.app
- **Sign in:** https://busy-in.vercel.app/login

## Notes for the reviewer

This application tracks inventory across locations using an append-only stock
ledger. On-hand quantities are derived from movements, never entered as an
editable balance. Item changes and permanent team notes have a separate audit
timeline.

- All ten required goals are implemented; optional stretch features were excluded.
- The accounts below are dedicated assessment/demo accounts, confirmed by the
  owner. Their credentials are intentionally public; do not use them for private
  information. The demo is shared, so another reviewer's changes may be visible.
- Public registration is disabled. Managers provision staff and assign locations.
- Start with **Overview**, then **Stock & movements**. Open an item to inspect
  location balances, record movements, or view history and notes. Manager tools
  appear only for the manager account.
- Stock history, notes and item audit events cannot be edited or deleted.
  Receipts/imports make real, permanent entries; correct errors with new movements.
- Dashboard reporting uses **Asia/Kolkata** and Monday-based weeks. Quantities
  with different unit labels are reported separately, without implicit conversion.
- CSV examples and instructions are in [`samples/`](samples/README.md). They are
  not auto-imported. Existing SKUs fail item import rather than being overwritten.
- The live login page is reachable. Most detailed verification was local, not a
  complete regression run against the deployed application. First-request latency
  and database sleep/wake behavior have not been measured; no specific wake-up
  delay is claimed.

## Demo credentials

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| Inventory manager | kishore | `krishkishore@123gmail.com` | `Kishore@2004` |
| Warehouse staff | vasanthi | `vasanthi@gmail.com` | `1q2w3e4r5t` |

Manager access includes catalogue maintenance, locations, staff provisioning,
assignments, all movement types and alert dismissal. Staff can record receipts,
issues and transfers only at assigned locations; they cannot manage catalogue
records, record adjustments or dismiss alerts.

These are reviewer login credentials, not deployment secrets. Database connection
strings, Better Auth secrets and other private configuration remain outside the
repository.

## Stack

| Layer | Technology | Reason |
| --- | --- | --- |
| Frontend | Next.js 16 App Router, React 19, TypeScript | Shared typed application with server-rendered pages and focused client forms. |
| UI | Tailwind CSS 4, existing shadcn/ui Base UI primitives, Lucide icons | Consistent forms, navigation and responsive layouts without another UI framework. |
| Backend | Next.js Server Actions and route handlers, Zod | Server-side validation and permission checks, reusing domain services for forms and CSV imports. |
| Authentication | Better Auth | Email/password sessions, disabled public signup and manager-controlled staff creation. |
| Database | PostgreSQL, Prisma 7 with the pg adapter | Transactions, row locks, exact decimal quantities and persistence-level constraints. |
| Hosting | Vercel application; separately hosted PostgreSQL | One Next.js deployment for pages and server-side logic. Free-tier capacity/sleep characteristics are not independently benchmarked. |
| Testing | Node test runner, tsx, React server-rendering tests and explicit PostgreSQL suites | Business-rule, presentation, constraint, concurrency and rollback coverage. |

## Goal checklist

“Implemented” describes the code and recorded tests, not a claim that every
workflow has been manually verified on the live deployment.

| # | Goal | Status | Notes |
| --- | --- | --- | --- |
| 1 | Accounts and roles | Implemented | Email/password login, active-account checks, manager/staff permissions and manager staff provisioning. Local browser checks covered both roles and direct manager-page denial for staff. |
| 2 | Items and categories | Implemented | Manager create/edit, case-insensitive unique SKUs/category names, exact reorder levels, archive/restore and transactional audit events. Archived items reject new movements. |
| 3 | Stock movements | Implemented | Receipt, issue, transfer and signed adjustment, with actor, location details and deterministic paginated history. |
| 4 | Append-only ledger | Implemented | SQL mutation-blocking triggers, ledger-derived balances, atomic transfers, actor/item locks, negative-stock rejection and required adjustment reasons. Replay keys prevent duplicate movement submissions. |
| 5 | Staff-location assignments | Implemented | Manager-only many-to-many assignments; staff transfers require both endpoints. Writes recheck current permissions inside transactions. |
| 6 | Server-side discovery | Implemented | Name/SKU search, category/location/status/reorder filters, numeric sorting, pagination and matching count. Location scope includes zero-stock items. |
| 7 | CSV import/export | Implemented | Independent per-row item/receipt results through existing domain services; receipt replay protection; exact item-by-location export including archived/zero rows and formula-safe text. Manager/staff export GETs verified locally. |
| 8 | Dashboard | Implemented | Active/low-stock counts, today's movements, distinct items this week, unit-separated category/location stock and eight-week receipt/issue charts with exact-value tables. |
| 9 | Immutable item timeline | Implemented | Atomic creation/field-change events with actor and old/new values, plus permanent staff/manager notes. Persistence triggers block mutation. |
| 10 | Low-stock alerts | Implemented | Global active-item thresholds, navigation count, shared manager dismissal and persistent episodes that recover/reappear. Archive/restore and reorder changes synchronize episodes transactionally. |

## Verification and known gaps

Latest recorded local checks:

- **152 tests passed:** 130 logic tests and 22 server-rendered UI tests.
- Lint, TypeScript/production build and diff whitespace checks passed.
- Explicit PostgreSQL suites have separately exercised ledger concurrency,
  permissions, immutable history, alert lifecycle, dashboard calculations,
  discovery and CSV behavior. They are not all part of the default test command.
- Local manager/staff browser review covered navigation, protected-page access,
  stock search/filter states, history presentation, movement-type controls and CSV
  export responses. Sampled final Lighthouse audits scored 100 accessibility.
  These scores are not comprehensive manual accessibility certification.

Remaining verification:

- Full live create → receive → transfer → issue → inspect-history regression.
- Browser CSV mixed-row imports/replay and alert dismissal → recovery → reappearance.
- Narrow-screen authenticated layouts, breakpoint changes, and further keyboard/
  screen-reader review.
- A staff browser scenario with an unassigned location; the reviewed account
  displayed all three locations.
- Actual attachment/spreadsheet opening and independent export-row reconciliation.
- Development navigation occasionally stalled on a loading shell. Cache-bypassing
  reloads/local production checks recovered the reviewed pages; the cause is not
  established or claimed fixed.

Detailed evidence and remaining checks:
[`docs/quality-review.md`](docs/quality-review.md).

## How much time did you actually spend?

**Within 12 hours**, as reported by the project owner.

AI assistance was used for implementation, tests, debugging and documentation.
Actual prompts, failures and corrections are recorded in
[`docs/ai-prompts.md`](docs/ai-prompts.md); build progress and decisions are in
[`docs/plan.md`](docs/plan.md) and [`docs/decisions.md`](docs/decisions.md).

## What would you do next, with another 12 hours?

1. **4 hours:** automate full manager/staff browser workflows against isolated test
   data, including CSV partial failures/replay and alert recovery.
2. **3 hours:** complete narrow-screen, keyboard and screen-reader testing, and
   investigate the intermittent development loading-shell behavior.
3. **3 hours:** measure larger-catalogue query/export performance and synchronous
   CSV execution time against hosting limits.
4. **2 hours:** repeat live deployment smoke tests and improve operational
   diagnostics, connection-pooling documentation and recovery instructions.

## What are you least happy with in this codebase, and why?

- **CSV processing is synchronous and sequential.** The 512 KB/1,000-row limit
  bounds input, but large imports can approach serverless execution limits.
  Receipts need explicit request IDs to deduplicate across a full page reload.
- **Export materializes the complete item × location matrix in memory.** This is
  straightforward for the assessment dataset, but needs measurement and likely
  streaming at larger scale.
- **Browser regression coverage is incomplete.** Unit, rendering and database
  evidence is stronger than automated end-to-end and cross-device coverage.
- **Some pickers load their full option lists.** Searchable/paginated choices
  would be preferable for a much larger catalogue or staff roster.
- **Operational behavior needs more evidence.** Deployment capacity, database
  sleep/wake latency and the intermittent development loading stalls need explicit
  measurement rather than assumptions.
