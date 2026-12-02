# Add-only demo catalogue

## Approved scope and acceptance

Owner explicitly approved writing 4 demo categories and 12 items to the configured
database, which may also serve production. No accounts, locations or stock movements.
All names are clearly marked Demo; SKUs use a stable DEMO- prefix.
Existing case-insensitive category names/SKUs are skipped, never overwritten.
Each new item uses changeItem, so creation and CREATED history are atomic.

## Usage

```sh
pnpm seed:demo
```

Requires DATABASE_URL and exactly one active manager. If there are multiple, select
the approved actor explicitly with DEMO_MANAGER_ID (UUID). No passwords needed.
The script uses existing category/item services, which recheck manager access
inside each mutation transaction. Partial runs can be safely resumed: existing
rows, including subsequently edited/archived items, are left alone. Do not auto-run
this script on install/build/deploy. Do not delete demo records to undo a seed;
their history is immutable. Existing rename/SKU changes may free the original seed
keys, so a later run can add a new fixture under that original key.

Modules: lib/demo fixtures/orchestrator, scripts/seed-demo-catalog.mts and isolated
fixture/idempotence tests. No migration/dependency required. Stock starts at zero
for newly created items, derived from their empty ledger, not a stored balance.

## Execution and verification

- Owner approved “Add to configured database.” Ran `pnpm seed:demo` after 95
  isolated tests, lint and production build/TypeScript passed.
- First run created 4 categories and 12 items. Second run created nothing and
  skipped all 4/12, confirming real database rerun behavior.
- Read-only verification confirmed all 12 active demo items and their category/
  reorder data, exactly one manager-attributed CREATED event each, and zero stock
  movements for the new items. These demo rows are intentionally retained.
- No existing rows overwritten, accounts/locations/movements added, migration,
  production configuration change, app deployment or commit.
- Browse `/stock` and search `Demo` or `DEMO-`; category filters show the four
  demo groups. New items all have zero ledger-derived stock. Use normal receipt
  forms if you later want stock—this seed deliberately does not record quantities.
