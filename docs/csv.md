# CSV import and export (requirement 7)

## UI refresh

Upload pages now use shared labelled native file inputs, explicit limits and
format guides, plus summary tiles and row-specific result tables. Recorded,
replayed and failed receipts remain distinct. Receipt session IDs remain frozen
and exact quantities are displayed without conversion. Example CSV values are
labelled as examples, not promises that those records exist. See
`docs/ui-refresh.md` Phase 5 for checks and pending authenticated verification.

## Scope

Requirement 7 is implemented as three slices:

1. **Item import** — managers create items from a CSV file.
2. **Bulk receipt import** — active users record receipt movements from a CSV file.
3. **Stock export** — active users download current on-hand quantities for every
   item by location.

Item import and receipt import process rows independently. Every row reports its
own result, and one failed row never rolls back earlier successful rows. Each row
is still atomic on its own.

## Item import

### Entry point and permissions

- `/manager/items/import`, linked from `/manager/items`.
- The page and the Server Action require an active manager. The shared
  `changeItem` service rechecks the actor inside every row transaction, so a
  direct action call by staff or an inactive account creates nothing.

### CSV contract

Required columns:

```text
sku,name,description,unit_of_measure,reorder_level,category
```

- Category is matched case-insensitively by name. Unknown categories fail that
  row; the import does not create categories.
- All other fields use the same `itemSchema` as the item form: trimmed values,
  SKU/name/unit length limits, non-negative reorder level with at most 3 decimal
  places.
- A row with an existing SKU (case-insensitive, including archived items) fails
  with the normal duplicate message. Imports never edit or restore existing items.
- Each created item goes through `changeItem`, so it receives its immutable
  `CREATED` event and low-stock evaluation in the same transaction.
- Files must have a `.csv` extension, be at most 512 KB, and contain at most
  1,000 data rows.

### Results

The response shows a summary (`created`, `failed`, `total`) and a table with the
CSV row number, SKU, status, message, and a link to each created item.

## Bulk receipt import

### Entry point and permissions

- `/stock/import`, linked from `/stock`.
- Any active user may open the page. Every row goes through `recordMovement`, so
  staff can import only into locations assigned to them; managers can import
  anywhere. Archived items, unknown items/locations and invalid quantities fail
  the row. A failed row writes no movement.

### CSV contract

Required columns:

```text
sku,location,quantity
```

Optional columns:

```text
location_id,request_id
```

- SKU and location names are matched case-insensitively.
- If two locations share a name, the row must supply `location_id`. When both
  name and ID are supplied, the name must match the ID.
- Quantities are positive, exact, and limited to 15 integer and 3 decimal digits.
- `request_id` may be supplied for an externally managed idempotency key.
  Otherwise a deterministic UUID is derived from the page's import session, the
  row number, and the payload.
- The page's import session ID is frozen in client state, so retrying the same
  form and file replays through the movement service instead of adding duplicate
  receipts. A full page reload starts a new session; supply explicit
  `request_id` values if deduplication must survive reloads.

### Results

The response shows a summary (`recorded`, `replayed`, `failed`, `total`) and a
table with row number, SKU, location, quantity, status, message, and a link to
each affected item. `replayed` means the movement already existed and no
duplicate was added.

## Stock export

### Entry point and permissions

- `/stock/export`, linked from `/stock`.
- The route checks for an active user server-side; anonymous requests are
  redirected to `/login`.

### Contract

- Include **all items**, active and archived. An `archived` column makes status
  explicit.
- Include **all locations**, including zero-stock item/location combinations, so a
  missing row is never mistaken for zero.
- Include item and location UUIDs because location names are not unique.
- Quantities are derived from the immutable ledger:
  receipts + incoming transfers - issues - outgoing transfers + signed
  adjustments. No stored balance is read or written.
- Exact `Decimal(18,3)` sums are emitted as normalized decimal strings without
  binary floating-point conversion.
- The export is unfiltered; `/stock` filters affect only the on-screen table.
- Header:
  `sku,name,category,unit_of_measure,reorder_level,item_id,location_id,location,on_hand,archived`.
- Rows are ordered by item name, item ID, location name, and location ID. Text
  cells are quoted, embedded quotes are doubled, and rows use CRLF.
- Spreadsheet formula starts (`=`, `+`, `-`, `@`, tab, carriage return) are
  prefixed with an apostrophe in text cells.

## Implementation

- `lib/csv/parse.ts` — RFC 4180-style parser with BOM handling, quoted commas and
  newlines, structural validation, duplicate/unknown/missing header checks, and
  row/size limits.
- `lib/csv/upload.ts` — `.csv` extension and 512 KB upload validation.
- `lib/items/import.ts` — item row validation and per-row creation.
- `lib/stock/import-receipts.ts` — receipt row resolution, deterministic request
  IDs, and per-row movement recording.
- `lib/stock/export.ts` — export SQL, exact normalization and CSV serializer.
- `app/manager/items/import/` and `app/stock/import/` — guarded pages, Server
  Actions and client result tables.
- `app/lib/stock-export.ts` and `app/stock/export/route.ts` — guarded export read
  and CSV response headers.
- No schema, migration, dependency or stored balance was added.

## Sample files

`samples/items-import.csv` and `samples/receipts-import.csv` are ready-to-upload
examples validated against the configured database. See `samples/README.md` for
what each file changes and how to trigger a deliberate row failure. Uploading them
creates real items and ledger movements.

## Verification

- `pnpm test`: **124 passed, 0 failed**. Ten CSV tests cover parsing, headers,
  item row results and continuation, structural rejection, receipt resolution,
  duplicate location names, deterministic IDs, domain failures, replay status,
  and empty uploads.
- `pnpm test:db:import`: **1 passed, 0 failed**. The isolated-schema suite commits
  real rows and covers:
  - staff/inactive item-import denial and manager creation;
  - per-row duplicate, invalid reorder and unknown-category failures;
  - creation events and exact reorder values;
  - no overwrite on repeated item import;
  - receipts committed to the correct locations and exact balances;
  - ambiguous duplicate location names and explicit `location_id`;
  - archived-item rejection with no movement written;
  - staff location permission failures with no partial write;
  - replay on a repeated form session with exactly one movement;
  - structurally invalid files changing nothing.
- `pnpm test:db:export`: **1 passed, 0 failed**. The rollback-only suite covers
  active/archived items, duplicate location names, zero balances, all ledger
  effects, exact fractional sums, CSV output and rollback absence.
- `pnpm lint`, `pnpm exec tsc --noEmit` and `pnpm build` passed. The build lists
  `/manager/items/import` and `/stock/import` as partial-prerender pages and
  `/stock/export` as a dynamic route.
- Anonymous production-mode requests to both import pages and `/stock/export`
  streamed a redirect to `/login`; no import UI or CSV data was returned.

## Limits and pending checks

- Authenticated browser upload/download and opening the CSV in a spreadsheet have
  not been exercised by the assistant.
- Rows are processed sequentially with one transaction per row. A 1,000-row file
  can approach serverless execution limits; a future version could stream
  progress or use a background job.
- There is no preview/dry-run and no downloadable error-report CSV.
- Item import only creates items; it does not update, archive or restore.
- Receipt import only records receipts; issues, transfers and adjustments remain
  form-only.
- Re-uploading the same receipt file after a page reload creates a new import
  session. Use explicit `request_id` values when deduplication must survive
  reloads.
- The export is materialized in memory. At much larger scale, stream the response
  or add a bounded export policy.
- No deployment or commit was made in these slices.
