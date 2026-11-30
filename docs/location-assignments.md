# Manager staff/location assignments

## Scope and acceptance criteria

The owner verified location creation and reload, then approved this slice.

- Active managers open `/manager/assignments` from home. Anonymous/inactive visits
  redirect to login; staff visits redirect home without management data.
- Select one STAFF user and one location per assignment. A user can have multiple
  locations and a location can have multiple staff. Manager accounts are not choices.
- Show existing links with staff name/email/status, location, assignment time,
  and assigning manager; paginate 20 per page, newest first.
- Server Actions validate UUID IDs using Zod and reload actor permissions. Mutation
  transactions recheck the active manager and validate the target staff role.
  Never accept assignedById from form fields.
- Invalid/missing/deleted selections get helpful errors. Duplicate pairs are rejected
  with a clear message, including concurrent creates via the composite PK.
- Unassign deletes only that pair. It never deletes users, locations, credentials,
  or history. Repeated stale removal succeeds with "already removed" feedback.
- Unassign can clean up a legacy link even if its user was later promoted; only
  adding a link requires the target's current role to be STAFF.
- STAFF accounts can be assigned even when inactive; their status is displayed.
  Assignment does not reactivate them or grant login. This preserves the brief's
  ability to assign any staff without introducing an unapproved lifecycle policy.
- Use the established shadcn/next-form/useActionState/Server Action pattern, pending
  indicators, safe field/errors, success feedback, and revalidation.
- Empty staff/location options point to existing creation screens; empty assignment
  list is explicit. Read errors must not masquerade as empty successful results.
- No bulk assignment, role changes, account activation, location editing, movement
  permission UI, or transfer-endpoint policy is introduced.

## Files and architecture

Add shared Zod assignment schemas, state/submission helpers, and a Prisma mutation
service under `lib/assignments`; add server-only list/options queries under
`app/lib`; add page/form/actions/removal controls under `app/manager/assignments`;
update home navigation and docs/tests. Reuse existing User/Location/LocationAssignment
models and generic manager authorization. No schema migration is required.

## Verification plan and limits

Run default isolated tests plus explicit rollback-only PostgreSQL tests for real
links, duplicate prevention, role enforcement, unassignment, and record retention.
Run lint/build/TypeScript and anonymous production HTTP checks. No persistent test
assignments/accounts should remain. Mark authenticated browser selector/creation/
removal/reload checks unverified unless actually exercised.

## Implemented behavior and verification

- `/manager/assignments` is linked from the manager home page. Its server-only
  query requires the current active manager before reading records/options.
- Staff picker contains only STAFF accounts and labels inactive accounts; location
  choices show name plus a short ID suffix because names are not unique.
- Assignment rows show staff email/status/role, location, assigner, UTC date, and
  Unassign. Count and page rows share a repeatable-read snapshot; pagination is 20
  per page with a stable assignedAt/userId/locationId order.
- Server Actions use separate fixed assign/unassign operations, shared UUID
  validation, current-user lookup, and a transactional mutation service. User rows
  are locked in ID order before rechecking actor/target roles; no request-supplied
  assignedById is used. FK/PK errors map to safe stale-selection/duplicate messages.
- Unassign uses deleteMany restricted to the composite pair. The existing users,
  locations, auth credentials, and unrelated links are not deleted. A promoted
  user's old link can still be removed. Repeated removal is a safe no-op.
- Both mutations revalidate the page. The changed total is a live status; successful
  removal also removes the row. Form failures stay visible with preserved choices.
- `pnpm test`: all 51 tests passed, including nine new assignment/schema/submission
  tests. `pnpm lint` and production build/TypeScript passed.
- `pnpm test:db:locations`: passed after extending the rollback-only PostgreSQL test
  to use real assignment services. Verified spoofed assigner rejection, multiple
  links, duplicates, wrong-role/missing selections, non-manager/inactive-manager
  rejection, inactive STAFF assignment without reactivation, repeated removal,
  cleanup of a promoted user, and preservation of user/location records.
- Synthetic rows were rolled back and absence checked. No schema migration or
  persistent real user/location/assignment changes.
- Anonymous production HTTP checks passed for normal/invalid-page URLs: redirect
  to login without exposed controls or assignment records.
- Authenticated browser selector/pending/error behavior, assign/unassign automatic
  refresh and reload remain manual checks. Concurrent HTTP load was not tested.
- Pickers currently load minimal fields for all staff/locations, suitable for the
  small-distributor scope. Searchable paged selectors are a known scaling follow-up.
- This implements assignment management only. Future movement operations must
  enforce these assignments; transfer source/destination policy remains undecided.
