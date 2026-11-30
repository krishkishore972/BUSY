# Immutable item history foundation

## Scope and acceptance checks

Create and migrate ItemEvent only, using the existing Item/User tables. Event
kinds: CREATED, FIELD_CHANGED, ARCHIVED, RESTORED, NOTE. Every row has item, actor,
and creation timestamp. Store fieldName, oldValue/newValue JSONB, or noteText
depending on kind. No updatedAt because rows cannot change.

- Valid creation, field-change, archive, restore, and note rows can be inserted.
- Nonexistent item/actor IDs are rejected; referenced items/users cannot be deleted
  or have IDs changed through cascading FK operations.
- Enforce event payload shapes with SQL CHECKs. FIELD_CHANGED permits only the
  mutable Item fields and requires distinct old/new values. Notes are non-blank.
- Database triggers reject UPDATE, DELETE, and TRUNCATE, even when the actor is
  an application manager. Do not claim a database owner/superuser cannot disable
  schema protections; migration credentials remain a separate trust boundary.
- Verify rejection with Prisma and raw SQL, not just absence of API routes.
- Add `(itemId, createdAt, id)` timeline and actor lookup indexes.
- No item mutation API/UI, notes UI, or automatic audit writing in this step.
  Those services must later derive actor/previous values server-side and write
  item changes plus audit rows in the same transaction.

## Event payload contract

| Kind | fieldName | oldValue | newValue | noteText |
| --- | --- | --- | --- | --- |
| CREATED | SQL null | SQL null | JSON object: creation snapshot | SQL null |
| FIELD_CHANGED | sku/name/description/unitOfMeasure/reorderLevel/categoryId | JSON value | Different JSON value | SQL null |
| ARCHIVED | archivedAt | JSON null | JSON string: archive timestamp | SQL null |
| RESTORED | archivedAt | JSON string: previous archive timestamp | JSON null | SQL null |
| NOTE | SQL null | SQL null | SQL null | Non-blank text |

Prisma distinguishes `Prisma.DbNull` (SQL NULL) from `Prisma.JsonNull` (JSON null).
Lifecycle timestamps are ISO strings in JSON; the future application schema must
validate their format. SQL shape checks ensure JSON string versus null, not the
full business meaning of every value or equality to current Item state.
Creation snapshots can contain multiple fields; field changes use one row per
changed field. Historical category labels, if desired, need an explicit snapshot
contract before item editing is implemented.

## Planned changes and verification

Prisma model/enum and User/Item relations, additive migration with constraints/
triggers, regenerated client, explicit `test:db:item-history` rollback-only test,
and updated architecture/schema/decisions/progress/AI-prompt docs. Test all valid
event shapes, malformed shapes, FKs, ordering, mutation rejection, and rollback.
Do not modify existing items/users or retain test records.

## Implemented migration and results

- Applied `20261130000200_immutable_item_events` and regenerated Prisma Client.
  ItemEvent has native UUID IDs/FKs, ItemEventKind enum, nullable JSONB values,
  conditional text fields, and server-default timestamptz(3), without updatedAt.
- `item_event_payload_shape` enforces the contract above and uses `IS TRUE` so
  SQL NULL/unknown cannot accidentally pass a malformed event branch.
- `reject_item_event_mutation` plus row UPDATE/DELETE and statement TRUNCATE triggers
  reject rewrites/removal. Restrictive Item/User delete/update FKs retain references.
  No application manager exception exists.
- SQL-only CHECK/function/triggers must be preserved in future migrations; a
  Prisma schema diff alone does not prove those protections exist.
- `pnpm test:db:item-history` passed all valid kinds, malformed payload rejection,
  SQL-vs-JSON null semantics, FK retention, ordering, Prisma/raw mutation rejection,
  note immutability, TRUNCATE rejection, and enabled trigger inspection.
- Test changes were inside an outer transaction deliberately rolled back, with
  absence of synthetic events/items/categories/users checked afterward.
- All 59 default tests and both prior rollback-only catalog/location suites passed.
  Lint, production build/TypeScript, migration status, and Prisma schema diff passed.
- Existing records were not modified and no test history was retained.
- Foundation criteria are met. Automatic item/audit transaction integration, actor
  derivation, API authorization, note submission, and timeline UI remain pending.
  SQL shape validation cannot prove supplied snapshots match the actual old/new
  Item values; the future service must construct them from database state.

## Follow-up — item lifecycle integration

`lib/items/change-item.ts` now constructs creation, per-field and archive/restore
events atomically with manager item mutations. Detail pages display paginated
history. Decimal snapshots are canonical strings; category changes store IDs.
No-op saves produce no events. The new `test:db:items` suite verifies audit failure
rolls back item changes. Staff notes and arbitrary direct Item SQL auto-audit are
not implemented. See `docs/items.md` for the current slice and verification gaps.
