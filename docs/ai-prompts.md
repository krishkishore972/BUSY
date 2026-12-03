# AI prompts

## Complete submission

Owner requested “Complete SUBMISSION.md” and supplied repository/live URLs and
reviewer account credentials. Before publishing them in a public document, asked
whether both accounts were dedicated demo accounts, what time was actually spent,
and whether the unrelated pasted message could be removed. Owner confirmed
dedicated accounts, “within 12 hours i did this”, and authorised removal.

Replaced the template with links, dedicated demo login details, reviewer notes,
stack rationale, honest implementation status for all ten goals, test evidence,
remaining browser/live checks, the reported time, future priorities and weaknesses.
Live login URL was reachable; did not claim a complete live regression or verified
hosting plan/cold-start behavior. Credentials are not duplicated in this log.
Documentation-only task; no deployment, commit or push.

## Staff Phase 6 follow-up

After being asked to switch to staff, owner said “logged in”.
Confirmed Staff role and no management navigation, seven direct manager GET home
redirects, no adjustment option or alert-dismissal forms, stock/note/receipt-upload
access and real CAB-001 form search. Staff export GET retained all 57 data lines
despite the search filter. Drawer role links/Escape/focus return passed. Stock
audit scored 100 accessibility/best practices/SEO.

No permanent submissions, token extraction or source changes. All three sites
were displayed by this account; did not fabricate an unassigned-site rejection
test or modify assignments to create one. Narrow-screen and write workflows
remain pending. Last code suite is 152 passing tests; this pass updates docs only.

## Signed-in Phase 6 follow-up

Owner said “logged in”. Used the manager browser session for read-only review,
without extracting tokens or submitting permanent writes. Verified dashboard/
navigation, drawer focus containment/Escape/focus return, stock filter states,
detail/type-switching UI, manager pages, category disclosure and CSV export GET.
Dev navigations sometimes stalled on a fallback; cache-bypassing reloads and a
temporary production build were used rather than counting missing content as a
pass. The cause remains unconfirmed; signed-in iframe responsive measurements
were also rejected as hidden and cleaned up.

Alert audit failed definition-list semantics (96 accessibility); moved its unit
context outside dl and added a regression assertion. Rebuilt alert audit scored
100. Server log surfaced assignment query-overlap; a separate read-only query
reproduced one pg warning, then sequential batch reads produced zero. Added two
tests, preserving output/ordering. Final suite 152 passed, lint/build passed.
Sampled page audits all passed after the fix. Stopped only the temporary QA server
and returned the browser to port 3000. Staff/narrow-mobile and permanent-write
workflows remain pending in `docs/quality-review.md`.

## UI refresh — Phase 6 quality/accessibility/workflow review

Owner requested: “quality, accessibility and workflow review. continue”.
Reviewed anonymous login in Chromium and audited with Lighthouse: accessibility
96 due to muted footer contrast 4.43:1. Darkened the shared token; rerun scored
100 accessibility/best practices/SEO, no failures. Added focusable named data
scroll regions, link focus outlines and drawer desktop-breakpoint/path cleanup.
Three new regression tests; 150 default tests, lint and build passed.

Keyboard skip link/tab sequence and rendered 320px/1440px login layouts verified.
Initial frame readings caught hidden SSR inputs (not counted as rendered success);
an offscreen rAF-based attempt timed out, so inspected/cleaned up and switched to
a visible responsive frame with separate reads after rendering. QA frames removed.
Anonymous login guards checked on 11 routes. No credentials or authenticated
session available, so authenticated workflow completion is explicitly pending
in `docs/quality-review.md`. No inventory writes, migration, deployment or commit.

## UI refresh — Phase 5 alerts, CSV and login

Owner requested: “alerts, CSV and login styling. implement”.
Restyled alert cards/empty states/dismissal feedback; introduced shared native CSV
upload and per-row result panels; styled format guides and login composition.
Preserved actions, alert rules, import limits, exact quantities, receipt replay
session and authentication/password contracts. Added six rendering tests; those,
lint and production build passed on the first run. Browser check on anonymous
localhost login at 912px found no overflow or console errors on load; blank
submission produced field errors and focused email. Authenticated workflows and
narrow-mobile/full-desktop review remain pending. No deployment or commit.

## UI refresh — Phase 4 manager workspace

Owner requested: “manager workspace styling. start implementing”.
Added shared management presentation and restyled items/category/location/
assignment pages, manager item detail, archive/restore controls and staff creation.
Preserved all guards, Server Actions, field names, password handling and business
services. Four rendering tests passed, along with 141 total default tests and the
production build. First lint run flagged children props in the new createElement
test fixture; changed the fixture to call pure server presentation components
directly. Authenticated visual and form interaction rechecks remain pending.

## UI refresh — Phase 3 stock discovery and detail

Owner requested: “stock discovery and item detail styling. implement”.
Restyled the filter/results workspace, scoped stock labels, status badges, item
location balances, transfer form grouping, permanent movement history and audit
timeline. Preserved existing reads, writes, permissions, request IDs and independent
history pagination. Added six server-rendered tests covering exact decimal
comparison, archive/zero display, duplicate sites, transfers, adjustment reasons,
escaped notes, pagination and GET filter controls. Tests, lint and build passed.
Authenticated visual and form interaction review remains pending.

## UI refresh — Phase 2 dashboard

Owner requested: “Phase 2: dashboard styling. implement”.
Restyled the overview header/actions, metric cards, category/location summaries,
and unit-separated SVG charts with exact-value tables. Preserved IST/Monday
boundaries and all aggregation logic. No invented trends, percentages or mixed-unit
totals. Added three server-rendered markup tests and included them in `pnpm test`.
128 existing tests and all three presentation tests passed. Authenticated visual
review remains pending; no existing browser session was available.

## UI refresh — Phase 1

Owner requested a phased UI revamp and then: “Phase 1—foundation and navigation.
start implementing”. Implemented a neutral/teal theme, desktop sidebar,
native-dialog mobile navigation, role-aware links, active parent routes,
account/logout controls, skip link and shared page header/state components.
Preserved business rules and existing routes. The sans font theme token referenced
itself; corrected it to the existing Geist variable. Added role/route regression
tests. 128 tests, lint and production build passed. Authenticated visual/mobile
keyboard checks remain pending; no deployment or commit.

## Stock-detail pg deprecation warning

Owner reported `Calling client.query() when the client is already executing a
query` at `StockItemPage`. The surrounding reads were already sequential;
Prisma's multi-relation movement include was the suspected internal overlap.
Replaced it with explicit sequential batched relation reads, without suppressing
warnings or changing dependencies. Added two regression tests; 126 tests and
the production build passed. Browser confirmation of warning removal is pending.

## Build command — missing generated Prisma Client

### Prompt

> update my build command > Build error occurred
> Error: Turbopack build failed with 1 error:
> ./app/lib/prisma.ts:3:1
> Error: Module not found: Can't resolve '../../generated/prisma/client'
>   1 | import "server-only";
>   2 | import { PrismaPg } from "@prisma/adapter-pg";
> > 3 | import { PrismaClient } from "../../generated/prisma/client";
>     | ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
>   4 |
>   5 | const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
>   6 | const prisma =

### What you got

Updated build to generate the Prisma client with the existing nonstandard config
filename before compiling Next.js. No database migration or data change.

### What you corrected

Previous build relied on locally generated files existing already; clean
checkouts/deployments do not include that git-ignored directory.

The prompts you actually used, in the order you used them, grouped by what you were trying to achieve. For each significant one: what you asked, what you got back, and what you had to correct.

Include at least one prompt that produced something wrong, and what you did about it.

If you did not use AI at all, say so here, and describe your process instead.

## Understand the assignment

### Prompt

> explain the assignment in detail in simple words

### What you got

A plain-language explanation of the ten required features, stock ledger rules, documentation, incremental git history, hosting, and submission requirements.

### What you corrected

No correction requested.

## Record the project owner's technology choices

### Prompt

> ok then we are building these, my choice is techstack
> nextjs for client side and server side because we can host nextjs app on vercel for free and postgresql db for its acid properties, record this decisions in appropriate file mentioned in assignment

### What you got

Recorded two decisions in `docs/decisions.md`: Next.js for frontend and backend with planned Vercel free-tier hosting, and PostgreSQL for ACID transactions. Documented deployment verification and concurrency considerations without selecting a database host or access library.

### What you corrected

No correction requested so far. No failed AI output has been documented yet; record an actual failure and its correction if one occurs rather than inventing one.

## Establish project-specific agent instructions

### Prompt

> I have created the Next.js application and moved the current files into Next.js application. Now create a agent.md file and mention all the necessary things in the agent.md file which are required to develop this application which includes the assignment details

### What you got

Expanded the existing application-root `AGENTS.md` (the standard agent instruction
filename) instead of adding a competing `agent.md`. Preserved the generated
Next.js rules and documented the ten assignment goals, confirmed stack, data
integrity and security guardrails, unresolved decisions, workflow, commands,
testing, documentation, git, deployment, and submission requirements.

### What you corrected

No correction requested so far. This was a documentation-only task; application
behavior was not changed or tested.

## Design and define the User model

### Prompts, in order

The user submitted the first prompt twice:

> I have integrated Prisma ORM and also provided Postgres SQL database URL in.env I think now we are now we can start designing database schemas,Let's start designing from user schema first.

> > isActive Disable access without deleting historical records
>
> explain this feild, what is it used for?

> good write the user model including isActive field

### What you got

Proposed the User fields and explained deactivation versus deletion. Then added
the User contract with UUID v7 ID, name, unique email, password hash, role
defaulting to STAFF, isActive defaulting to true, and timestamps using Prisma 8
syntax. Updated schema/progress documentation and the agent guide. Database
deployment and authentication implementation are outside this step.

### What you corrected

No user-requested correction so far. Authentication-library compatibility remains
pending; a passwordHash field does not implement secure login or session handling.

## Remove Prisma ORM v8

### Prompt

> remove prisma orm v8

### What you got

Removed Prisma 8 packages, its contract emission script, configuration, runtime
client, generated contract files, and onboarding guide. Preserved the User model
design in `docs/schema.md` and updated the agent guide, decisions, and progress.
Kept PostgreSQL configuration secrets untouched and did not modify the database
or install a replacement ORM.

### What you corrected

No user-requested correction so far.

## Recreate User with Prisma 7

### Prompt

> now i have came up with v7 of prisma now create the same user model again

### What you got

Added the same User fields and Role enum in `prisma/schema.prisma`, using Prisma 7
UUID v7 generation, native UUID/timestamptz types, and `@updatedAt`. Updated the
schema documentation, agent instructions, and progress without applying database
changes or changing the unfinished authentication configuration.

### What you corrected

No user-requested correction so far. Better Auth credential/session compatibility
remains pending; the standalone model is not a working authentication integration.

## Migrate Better Auth schema

### Prompt

> migrate the db with new schema upgraded by better auth

### What you got

Inspected the schema and database migration state. The database contained only
migration metadata. Corrected UUID foreign-key types and removed the duplicate
required User.passwordHash in favor of Account.password; configured Better Auth
UUID generation. Preserved the applied empty baseline and created/applied a new
transactional auth migration. Regenerated Prisma Client and verified migration
status, no database/schema differences, TypeScript, and lint. Updated docs.

### What you corrected

The previous standalone User.passwordHash proposal was incompatible with the
later Better Auth model: Better Auth stores credential hashes on Account and
does not supply the extra required User field. Removed it before database table
creation; no existing user data was removed. The generated auth foreign keys
also needed native UUID annotations to match the existing User key.

## Implement login and logout

### Prompt

> > Login and logout.
>
> lets start with login and logout

### What you got

Documented acceptance checks, then added a login form, protected home page,
logout, loading/error states, same-origin auth client, server-only guards, and
active-user checks. Disabled public sign-up pending provisioning. Added five
isolated Better Auth endpoint tests using Node's built-in runner. Tests, lint,
TypeScript, build, and anonymous production HTTP checks passed. No real accounts
or database contents were changed; live authenticated browser checks are pending.

### What you corrected

The first temporary production server was launched with a one-second timeout,
so the HTTP smoke check failed with connection refused. Relaunched with a longer
timeout; the same smoke check passed. No application change was needed for that
execution mistake. Node also warns about the TypeScript module type in tests;
this does not fail the tests and was not hidden by changing global module settings.

## Use shadcn/ui instead of custom buttons

### Prompt

> use schad cn ui componets remove the button component you have created

### What you got

Reused the existing shadcn Button and installed Input, Label, and Card using the
configured CLI. Converted login controls/card and error retry to those primitives.
Removed the custom logout-button file, retaining logout in a form using shadcn
Button. Updated docs. TypeScript, lint, all five endpoint tests, and build passed.
No authentication or database behavior changed; browser UI verification is pending.

### What you corrected

No user-requested correction so far.

## Use Zod for validation

### Prompt

> use zod for  TypeScript-first schema validation library

### What you got

Used the installed Zod dependency for a shared login schema, inferred input type,
client field errors, and server-side Better Auth validation. Preserved password
values and normalized emails. Added schema and endpoint tests; all ten tests,
lint, TypeScript, and production build passed. Documented conventions and limits.

### What you corrected

The first hook directly assigned ctx.body, and the direct-request normalization
test failed. Initially misattributed this to Better Auth validation order. Using
the supported returned context.body override proved normalization worked; corrected
the explanation, docs, and test expectations. Browser interaction checks remain
pending; no database changes were made.

## Follow the shadcn Next.js forms example

### Prompts, in order

The owner pasted the full `FormNextDemo` example (Bug Report form) from the guide,
including `next/form`, `useActionState`, Card/Field/Input/Spinner primitives,
returned values/errors/success, and a footer submit button, then requested:

> create form like this

While implementation was ongoing, the owner provided:

> https://ui.shadcn.com/docs/forms/next

The public reference contains the supplied example; the prompt was the full source
shown there, not a request to add a bug-report feature.

### What you got

Refactored login to the requested form pattern and a real Server Action. Added
Better Auth nextCookies integration, typed safe form state, field errors, and
pending spinner. Kept credentials/token values out of returned state. All 14
tests, lint, and build passed. Browser empty-submit/pending/field-error/focus checks
passed without creating database records.

### What you corrected

Initially implemented useActionState around the existing browser sign-in call.
After reading the supplied guide, changed to a real `"use server"` action as the
guide specifies. Successful live database login/cookie propagation still requires
an authorized provisioned account; did not claim it was verified.

## Manager-controlled signup

### Prompts, in order

> create a signup endpoint

After being offered manager-controlled versus public signup:

> > Manager-only account creation (recommended): a signed-in manager creates staff accounts.
>
> how do a manager create account for himself?

After discussion of a manual first-manager bootstrap:

> > Manager-only account creation (recommended)
>
> ok go with this

### What you got

Implemented `POST /api/staff` for active managers, strict Zod validation, safe
responses, same-origin JSON checks, transactional Better Auth creation with no
auto-login, and a manual first-manager bootstrap with refusal/locking guards.
Added tests, documentation, sanitized environment examples, and a tsx script
command. Public signup remains disabled. No real accounts or schema changes.

### What you corrected

The shell initially lacked Node/pnpm in PATH. Located the already installed
Node v24.21.0 toolchain and explicitly included its bin directory for verification;
did not install or replace a runtime. An initial file-rename patch had an empty
hunk and was rejected without changes; corrected the patch. All 23 tests, lint,
TypeScript, and build passed. Bootstrap with intentionally empty credentials
correctly exited 1 before database access. Real PostgreSQL creation/concurrency
and authenticated manager-session checks remain unverified.

## Debug first-manager bootstrap failure

### Prompt

The owner supplied terminal output from `pnpm bootstrap:manager`, including the
pg SSL-mode future-behavior warning, followed by:

```text
Manager bootstrap failed. Check database connectivity and configuration. Secrets suppressed.
[ELIFECYCLE] Command failed with exit code 1.
```

### What you got

Read-only database/auth initialization checks passed. A rollback-only synthetic
creation probe exposed missing Account.id in the Prisma adapter path. Added Prisma
UUID v7 defaults to Account, Session, and Verification and regenerated the client.
The live schema diff remained empty. All 24 tests, lint, and build/TypeScript
passed. Rollback-only PostgreSQL checks passed creation, credentials, login/session,
and Verification default generation, leaving no diagnostic records. No retry used
the owner's real manager password; `.env` and TLS settings were not changed.

### What you corrected

Memory-adapter tests had missed the Prisma adapter's assumption that model IDs
have client defaults. A first read-only inline probe also had a shell-quoting error
and never executed database operations; corrected it before continuing. Raw failure
details were inspected only for synthetic diagnostic records, with sensitive
environment values redacted. Documentation distinguishes verified rollback-only
paths from still-unverified committed bootstrap/browser/concurrency behavior.

## Build the manager-only Create staff page

### Prompt

> > build the manager-only Create staff page and verify the workflow above.
>
> ok build it

The referenced workflow was: create a STAFF account, preserve the manager session,
reject duplicate email, allow staff login, deny staff account creation, and keep
public signup blocked. The owner had reported successful inventory-manager login.

### What you got

Added `/staff/new`, a manager home link, shadcn/Zod form with useActionState and
Server Action, password-free typed form state, and shared permission policy.
Reused the existing transaction service with a fixed STAFF role. Both endpoint and
action now use the current-user lookup and shared authorization policy.
All 30 tests, lint, and production build passed. The full workflow passed in
isolated memory; anonymous production-page redirect/no-form checks passed.
No real database accounts were created or modified.

### What you corrected

Included isActive in the current-user helper's selected fields to support the
shared authorization policy. Authenticated browser/live PostgreSQL form execution
is still pending; did not describe the isolated workflow test as a live browser
test. User work and staged changes were preserved.

## Design the complete database

### Prompt

> create a db-design table:
> mention all entities that can be a db table,
> elaborate possible columns in every table,
> draw relationships among the tables
> explain the db-design

### What you got

Expanded existing `docs/schema.md` rather than adding a duplicate schema document:
table inventory, existing Better Auth fields, proposed inventory column tables,
Mermaid ER diagram, derived stock, immutable movements/timeline, alert episodes,
optional import persistence, constraints, transactions, indexing/scaling risks,
and open decisions. Only documentation changed; no schema migration or database
operation was performed. User-reported staff creation is distinguished from
independently executed tests.

### What you corrected

No owner correction yet. Candidate precision, naming rules, transfer access, alert
dismissal semantics, and optional features remain proposals pending review.

## Implement Location and LocationAssignment tables

### Prompts, in order

> > approve and implement only Location and LocationAssignment
>
> aproved, create location and location assignment tables

During verification:

> continue

### What you got

Added Prisma Location/LocationAssignment models and named User relationships,
composite assignment PK, restrictive FKs, indexes, UUID/timestamp defaults, and a
SQL non-blank name CHECK. Applied an additive migration and regenerated the client.
Names remain non-unique pending an explicit policy. No APIs/UI or role-enforcement
claims were added. Thirty existing tests, the explicit live rollback-only
database test, schema-diff check, lint, and build/TypeScript passed. Existing
accounts/data were preserved; synthetic test records were rolled back.

### What you corrected

The initial FK test reused an existing composite key when testing assignedById,
so PostgreSQL rejected the duplicate PK before reaching the intended FK failure.
Changed the test to an unused staff/location pair and reran successfully. This
was a test-data error, not a defect in the tables. Role checks remain server-side
work for the next slice; foreign keys only enforce referenced-row existence.

## Create and list locations

### Prompt

> > 1. Create and list locations
> > Add a Locations page.
> > Show existing locations.
> > Create a location with name and optional description.
> > Set createdById from the manager’s session—not form input.
> > Use shadcn, Zod, and Server Actions.
>
> lets start from here

### What you got

Added manager-only `/manager/locations`, paginated server list and empty/error
states, shadcn/Zod/useActionState creation form, real Server Action with current
manager checks and creator derivation, revalidation, and home navigation.
Extracted generic manager policy while keeping account-policy exports compatible.
Added 12 tests and extended rollback-only PostgreSQL coverage for creation and
stored reads. All 42 tests, database suite, lint, and production build passed;
anonymous production-page redirect checks passed. No schema/data migration or
persistent test records. Authenticated browser create/refresh remains pending.

### What you corrected

No owner correction yet. Did not treat passing unit/rollback-only tests as proof
of successful authenticated browser submission or automatic list refresh.

## Build staff/location assignment management

### Prompt

> > First, confirm you can create a location and see it after reloading.
>
> yes i can create and see after reloading
>
> > Then we’ll build a manager-only assignment screen to:
> > Select a location and staff member.
> > Assign staff to multiple locations.
> > Show existing assignments.
> > Unassign staff without deleting users or locations.
> > Display a helpful message for duplicate assignments.
> > The server must reject unauthorized requests and ensure the assignee is a STAFF account—not a manager.
>
> build

### What you got

Added manager-only `/manager/assignments`, staff/location picker form, paged links,
and Unassign controls using shadcn/Server Actions. Added UUID validation, safe state/
errors, current-user authorization, transactional role checks/ordered row locks,
server-owned assigner, duplicate handling, and harmless repeat removal. No schema
change. All 51 tests, expanded rollback-only PostgreSQL suite, lint, and build/
TypeScript passed. Anonymous production HTTP checks passed. Existing records were
not changed; synthetic test records rolled back.

### What you corrected

Removed an extra closing delimiter while extending the database test before
running verification. No production bug was discovered by the final test runs.
Authenticated browser selection/create/remove/reload and concurrent HTTP requests
remain unverified; picker options remain unpaginated as a documented scale limit.

## Create Category and Item tables

### Prompts, in order

> create both category and items table and migrate to db

After clarification of undecided uniqueness/precision:

> > SKU: case-insensitive unique—ABC-001 and abc-001 cannot be separate items.
>
> done
>
> > Category name: case-insensitive unique—avoid duplicate “Electronics” categories.
>
> done
>
> > Reorder level: non-negative Decimal(18,3), supporting fractional quantities without floating-point errors. No unit-conversion features.
>
> done

### What you got

Added Category/Item Prisma models and applied an additive database migration with
case-insensitive expression unique indexes, exact decimal reorder threshold,
non-blank/non-negative checks, archive field, and restrictive creator/category FKs.
Regenerated the client. Added rollback-only catalog database tests and documentation.
Database tests, 51 existing tests, lint, build/TypeScript, and schema diff passed.
Synthetic rows rolled back and absence checked. No UI/API/audit/optional features.

### What you corrected

Included an explicit rejection of PostgreSQL numeric NaN in the non-negative
CHECK, rather than assuming >= 0 alone excludes it. SQL-only indexes/CHECKs are
documented separately from Prisma field declarations; no misleading @unique
case-insensitivity claim. No failed catalog test run or owner correction.

## Build manager category management

### Prompt

> > A Categories page listing existing categories.
> > Create and edit forms using shadcn, Zod, and Server Actions.
> > Server-side active-manager checks.
> > createdById derived from the session.
> > Helpful case-insensitive duplicate-name errors.
> > Tests for permissions, validation, and persistence.
>
> build

### What you got

Added `/manager/categories`, manager navigation, paged list, shadcn create/edit
forms, Server Actions, shared Zod/state helpers, active-manager transaction checks,
session-derived creator, retained edit identity, and safe duplicate/missing errors.
Extracted shared pagination while retaining compatibility exports. All 59 tests,
both rollback-only database suites, lint, and build passed. Anonymous production
HTTP checks passed. No migration or persistent test data; authenticated browser
create/edit/list-refresh checks remain pending.

### What you corrected

The first build failed TypeScript because a union of schema parse results left
categoryId typed unknown. Added an explicit string narrowing, then build/TypeScript
passed. Default tests/database tests had already passed runtime behavior; did not
treat those as a replacement for type-checking or browser verification.

## Build immutable ItemEvent history

### Prompt

> > Create the ItemEvent table
> > Record item creation, field changes, archive/restore, and notes.
> > Store actor, timestamp, and old/new values.
> > Block updates and deletion—even by managers.
>
> build

### What you got

Documented the payload contract, then added/migrated ItemEvent and enum with
restrictive Item/User FKs, old/new JSONB, conditional shape checks, indexes,
and database triggers rejecting UPDATE/DELETE/TRUNCATE. Regenerated Prisma Client.
The new rollback-only history DB test, both prior DB suites, 59 default tests,
lint, production build/TypeScript, migration status, and schema diff passed.
Synthetic data rolled back and absence checked. No automatic item mutation audit,
note submission, or timeline UI was claimed.

### What you corrected

Used `IS TRUE` around the payload shape CHECK to prevent SQL NULL/unknown from
accidentally satisfying incomplete payloads, and distinguished Prisma.DbNull from
Prisma.JsonNull for lifecycle values. Explicit tests inspect enabled triggers and
attempt raw writes because ordinary Prisma diffs do not cover those SQL semantics.

## Build manager item lifecycle with atomic history

### Prompt

> > Build item management
> > Create/edit items with SKU, name, description, unit, reorder level, and category.
> > Archive/restore without deleting records.
> > Write each item change and its history together in one transaction.
>
> build
>
> done, lets continue with

### What you got

Added manager-only item list/create/detail/edit/archive/restore and paginated
audit timeline, shared schemas/form state/Server Actions, exact decimal handling,
safe duplicate/category errors and atomic locked Item/Event service. Default tests
(67), rollback-only item/history/catalog database suites, lint, production build/
TypeScript, and anonymous HTTP checks passed. No migration, deployment, or retained
test data. Authenticated browser behavior and concurrent HTTP load remain unverified.

### What you corrected

First tests failed because Node strip-only mode cannot handle a TypeScript
constructor parameter property. Replaced it with a declared field and assignment.
The first build also rejected the injected failing Prisma delegate's type;
used an explicit unknown cast in the test double. Reran tests/build successfully.
During review set service event timestamps after locks: PostgreSQL's default
CURRENT_TIMESTAMP is transaction-start time and may predate a waited-on edit.

## Investigate item creation's generic failure

### Prompt

Owner supplied GET/POST `/manager/items` HTTP 200 logs for createItemAction and a
screenshot showing “Unable to save the item. Please try again.” The screenshot
also shows the category placeholder instead of a selection.

### Result and limits

Re-ran the rollback-only item service test successfully. Added a regression that
blank category returns a category field error, and server-side diagnostics with
operation/stage/exception classification/Prisma code only. Raw error details and
user data stay out of both logs and action state. HTTP 200 is not proof of a saved
record. The reported browser failure remains unresolved pending its diagnostic
line; did not invent a database or category root cause.

## Approve stock-movement policies

### Prompt

> > Recommended rules to approve
> > Staff transfers require assignment to both locations.
> > Issues and adjustments cannot make stock negative at a location.
>
> approved

### Result

Recorded approved policies in Decision 20, proposed movement schema notes and
progress tracker. Both-endpoint assignment means application access, not physical
presence. Managers can transfer anywhere but cannot bypass non-negative stock.
Owner separately reported the item lifecycle/history workflow working. No ledger
code, migration, or test run was implied by this documentation-only approval.

## Design and implement the append-only stock ledger

### Prompts

> > Next: design and build the append-only stock ledger, with server-side permissions and safe concurrent transactions.
>
> give me the design for this

Owner then asked what Decimal(18,3) meant; explained exact total/fractional digit
limits and that sign rules are separate business validation.

> ok go ahead and implement this design

### Result and verification

Added StockMovement enum/model/migration with immutable triggers, finite/payload
CHECKs, restrictive FKs, unique request identity and indexes. Implemented shared
transactional movement service with actor/item locks, permission/archive/balance
checks, exact aggregation, replay/conflict handling and bounded safe retries.
Added active-user stock catalogue, per-item balances/movement form/history,
manager navigation integration, shadcn validation/state/errors and revalidation.

76 default tests, lint, build/TypeScript and anonymous production-mode HTTP checks
passed. New DB suite applied all migrations to unique temporary schemas and used
real committed concurrent transactions, then removed the test schemas and verified
absence. Both runs passed; second included lock-wait archive/assignment cases,
large aggregate precision and extra retry coverage. Public tables were not migrated
or edited. Authenticated browser workflow and applying migration to the app remain
pending; do not confuse isolated DB evidence with a production rollout.

### Implementation refinements and limits

Used scaled BigInt after SQL numeric sums instead of default-precision Decimal
addition, to preserve fractional quantities in very large totals. Existing owner
work was preserved. No failing verification run occurred in this ledger slice.
No optional features, mutable balances, app deployment, retained test fixtures or
automatic production migration were added.

## Apply approved stock ledger migration

### Prompt

> > May I apply the new migration to your configured database?
>
> migrate

### Result

Confirmed exactly one pending migration, reviewed the additive SQL, applied
`20261201000100_stock_ledger` using migrate deploy, and regenerated Prisma Client.
Migration status reports all six applied; schema diff reports no difference.
Read-only SQL catalogue assertions verified the table, both enabled immutability
triggers, finite/payload CHECKs, five restrictive FKs and unique request index.
No inventory test records inserted and no existing records changed. No app
deployment/commit performed; authenticated browser workflow remains to verify.

## Fix pg overlapping-query deprecation on stock detail

### Prompt

Owner reported:

> DeprecationWarning: Calling client.query() when the client is already executing a query is deprecated and will be removed in pg@9.0. Use async/await or an external async flow control mechanism instead.

Next.js attributed the warning to StockItemContent's Suspense boundary.

### Result

Located Promise.all around three groupBy balance queries sharing one interactive
transaction connection. Replaced with sequential awaits rather than removing
Suspense or hiding warnings. Added a regression rejecting overlapping queries and
checking exact signed balances. All 77 tests, lint, build/TypeScript and the
isolated-schema stock DB/concurrency suite passed. No migration/data edits.
Authenticated browser confirmation remains pending.

## Add staff notes to the shared item timeline

### Prompt

> > Verify stock workflows with both roles.
>
> verified
>
> > Add staff notes to finish the item timeline.
>
> continue with this

### Result

Documented note behavior before coding. Added shared note validation/state/service/
submission and Server Action, permanent-note form, and extracted shared timeline
query/renderer for staff stock detail and manager item detail. Notes preserve
author/time server-side, work on archived items and use event UUID for duplicate
retry protection. No migration, mutable note table, edit/delete API or stock change.

All 85 default tests, expanded rollback-only item-history tests, prior item lifecycle
tests, lint, production build/TypeScript and anonymous detail/timeline HTTP checks
passed. Synthetic rows rolled back and absence checked. Owner reports stock
workflows verified; authenticated note submit/reload/cross-role checks remain
pending. No deployment or commit, and no application-code verification failure in
this slice. Existing database triggers continue to enforce note immutability.

## Implement requirement 6 item search, filtering and sorting

### Prompt and clarification

> > complete item search, filters, and sorting—requirement 6.
>
> implement

Asked the owner whether selected location should scope displayed stock, stock
sorting and <= reorder filter. Owner selected:

> Location-specific (Recommended)

The option explicitly included zero-stock items so shortages remain visible.

### Result and verification

Documented acceptance before coding. Added shared Zod/query/URL helpers, bound
SQL candidate/ledger-sum CTEs, count/page service, GET filter form and server-rendered
stock table. Search name/SKU, category/location/status/reorder filters, three sorts
both directions, consistent match counts and stable pagination are implemented.
No catalogue or ledger is downloaded for browser-side filtering.

All 92 isolated tests, rollback-only discovery DB suite (two successful runs),
lint, production build/TypeScript and anonymous catalogue access checks passed.
Tests cover literal LIKE characters/injection input, exact global/location stocks,
all movement effects, zeros/equality, stale selections, combined filters, numeric
ordering and stable counts/pages. No migration/dependency/data changes, retained
test rows, deployment or commit. Authenticated browser filtering remains pending.
No failed verification run occurred in this slice.

## Add dummy categories and items

### Prompt and approval

> can you add some dummy categories and items

Asked whether to write a clearly marked 4-category/12-item demo set to the
configured database or only prepare a script, with zero initial stock and no
movements/accounts. Owner selected:

> Add to configured database

### Result and verification

Added stable Demo/DEMO- fixtures, add-only orchestration, manual seed script and
three fixture/rerun/failure tests. Existing case-insensitive names/SKUs are skipped,
never overwritten; existing item service creates audit history. Requires exactly
one active manager or an explicit actor selection. Never auto-run in build/deploy.

95 tests, lint and production build/TypeScript passed. First `pnpm seed:demo`
created 4 categories/12 items; rerun created nothing and skipped all 4/12.
Read-only checks confirmed active records, expected categories/reorder levels,
exactly one manager-attributed CREATED event each, and no stock movements. Demo
rows intentionally retained with owner approval; existing data/accounts/locations
were not changed. No migration/deployment/commit.

## Implement persistent low-stock alerts

### Prompt and approved rules

> > low-stock alerts—requirement 10.
>
> implement

Asked about archived items/shared dismissal and reorder/restore semantics. Owner
selected **Use recommended policy** (active items, shared dismissal) and **Yes,
reevaluate immediately** (reorder crossings and fresh low restore episodes).

### Result and verification

Documented scope, then added LowStockEpisode model/migration with backfill, partial
unique/open index and dismissal CHECK/FKs. Integrated global-stock episode sync
inside item/movement transactions; added stale-safe manager dismissal, `/alerts`,
and root-navigation count with revalidation/error states.

104 default tests, lint/build/TypeScript and anonymous alert HTTP checks passed.
The isolated-schema alert suite passed twice, covering full dismissal/recovery/
drop cycles, reorder/archive/restore, exact globals, stale/concurrent dismissals,
fresh-client persistence and atomic rollback. Existing isolated stock concurrency
suite passed; synthetic schemas were removed.

Asked permission to apply the migration to the potentially production-connected
database; owner chose **Apply migration now**, then said **continue**.
Confirmed one pending migration, applied `20261201000200_low_stock_alerts`, regenerated
client, verified all seven applied and a clean schema diff. Read-only checks found
13 current low items/13 open visible episodes with zero mismatches and confirmed
SQL protections. Four post-migration rollback DB suites passed. No existing items/
movements changed or test data retained. No app deployment/commit; authenticated
browser verification remains pending. Warned that production needs updated service
hooks before more stock mutations. No failed verification run in this slice.

## Implement the requirement 8 inventory dashboard

### Prompt and approved rules

Asked how to interpret the dashboard requirements before coding. Owner chose
**Asia/Kolkata** time, **Monday** week starts, active-only stock/low-stock metrics,
dismissed alerts included in true low-stock counts, archived history in activity,
the current week plus seven previous weeks, and separate stock totals/charts per
exact unit label with no implicit conversion.

### Result and verification

Documented acceptance in `docs/dashboard.md`, then added IST reporting-window SQL,
a five-query sequential repeatable-read report helper, a guarded server entry point,
dashboard cards/tables and server-rendered SVG charts per unit. The existing home
identity, logout, stock link and manager tools remain. No schema, migration or
dependency was added.

110 default tests, lint and production build/TypeScript passed. The new rollback-only
dashboard DB suite passed with a deliberately non-UTC session, covering IST midnight/
Sunday/Monday/year boundaries, transfer and distinct-item counting, dismissed/archived
semantics, exact mixed-unit stock, zero weeks and aggregate precision; all synthetic
rows were verified absent afterward. Anonymous production-mode access checks showed
the login flow and no dashboard data. Authenticated browser review, deployment and
large-data performance measurement remain pending. No real inventory changed, and
no commit was made.

### Corrections during verification

The first DB run exposed raw Date parameter/serialization shifts under a non-UTC
session; boundaries now bind and return explicit UTC ISO strings. A later run
exposed a PostgreSQL GROUP BY error from repeating a bound timezone expression;
the query now groups its selected expressions. The test's own direct movement
inserts also needed explicit offset strings to avoid adapter Date shifting. These
were real failed runs and were fixed before the final pass.

After the owner opened the signed-in dashboard, React reported a hydration
mismatch at the chart's SVG `<title>`. React 19 treats `<title>` as document
metadata and hoists it, so the server/client trees disagreed. Replaced the SVG
`<title>` and per-bar titles with `aria-label`/`desc` and the existing exact-value
table. 110 tests, lint and production build/TypeScript passed after the fix;
authenticated browser re-verification remains pending.

## Start CSV export

### Prompt and approved scope

> > start with CSV export today,
>
> start implementation

Implemented the read-only export first, without waiting for the import slices.
Documented the interpretation in `docs/csv.md`: all items (including
archived), all locations (including zero balances), item/location IDs to
disambiguate duplicate names, exact ledger-derived decimal strings, and safe CSV
text handling.

### Result and verification

Added the export SQL/serializer, guarded server caller, `/stock/export` route and a
download link with scope text on `/stock`. No schema, migration or dependency was
added. Text cells are quoted, embedded quotes doubled, rows use CRLF, and
formula-like starts are neutralized.

114 default tests, lint and production build/TypeScript passed. The rollback-only
export DB suite passed, covering active/archived items, duplicate location names,
zero balances, receipt/issue/transfer/adjustment sums, exact fractional values,
CSV output and post-rollback absence. Anonymous `/stock/export` returned 307 to
`/login`. Authenticated browser download/spreadsheet opening, deployment and commit
remain pending.

### Correction during verification

The first production build failed because `export const dynamic = "force-dynamic"`
is incompatible with the project's Cache Components configuration. Removed that
segment config; the route is already dynamic through the session/header read. The
next build passed and listed `/stock/export` as a dynamic route.

## Implement CSV imports

### Prompt and approved scope

> > Implement item CSV import, then bulk stock receipt import, both with per-row
> > results and the existing item/movement services.
>
> implement

Chose row-at-a-time imports so a bad row does not discard valid rows, while each
row remains atomic. Reused `changeItem` and `recordMovement` rather than inserting
items or movements directly. No schema or migration was needed.

### Result

Added the shared CSV parser/upload guards, item import and receipt import services,
guarded Server Actions and result pages at `/manager/items/import` and
`/stock/import`, plus links from the items and stock pages. Item import matches
categories by case-insensitive name and never updates an existing SKU. Receipt
import resolves ambiguous location names with `location_id` and derives stable
request IDs from a frozen page-session ID so retrying the same form replays instead
of duplicating receipts.

### Failed runs and corrections

- The first unit run failed because the receipt test fixture gave every location
  the same name, so the “unique name” case was actually ambiguous. Split the
  fixture into unique Warehouse/Store locations plus a separate duplicate pair.
- The empty-row fixture used `,,,` (4 columns) instead of `,,,,,` (6 columns), so it
  failed the column-count check before the empty-row check. Corrected the fixture.
- The DB test asserted an archived row's message before noticing that ambiguous
  location resolution runs first; moved the archived row to the unique Warehouse
  name and tested ambiguity with a dedicated Depot pair.
- `findUniqueOrThrow({ where: { sku } })` failed because SKU is only unique by a SQL
  case-insensitive index, not a Prisma unique field. Switched to `findFirstOrThrow`.
- TypeScript rejected indexing `flatten().fieldErrors` from `strictObject`; cast the
  field-error map to `Record<string, string[] | undefined>`.
- The receipt form originally used the server-generated import ID prop directly.
  Because the action revalidates the root layout, a re-render could replace the ID
  and defeat replay protection. Froze it with `useState` on first mount.

### Verification

124 default tests, lint, `tsc --noEmit` and the production build passed. The new
`pnpm test:db:import` isolated-schema suite passed, covering staff/inactive denial,
duplicate SKU, invalid reorder, unknown category, creation events, exact balances,
ambiguous location names, archived rejection, staff assignment failure, replay with
one movement, and no writes from invalid files. Anonymous production-mode requests
to both import pages streamed a redirect to `/login`. Authenticated browser uploads,
deployment and commit remain pending.
