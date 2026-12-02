# Sample CSV files

These files are ready to upload in the running app. They were validated against the
current categories, items and locations in the configured database, but **uploading
them changes real data**.

## `items-import.csv`

Upload at **`/manager/items/import`** as a manager.

- Creates five new items with the SKUs `SAMPLE-CABLE-001`, `SAMPLE-MOUSE-001`,
  `SAMPLE-PAPER-001`, `SAMPLE-PEN-001`, and `SAMPLE-TAPE-001`.
- Uses the existing categories `Electronics`, `Demo — Office Supplies`, and
  `Demo — Packaging`.
- The cable description is quoted because it contains a comma, which exercises the
  CSV parser.
- Running the import again fails each row with “SKU already exists”; it does not
  update or duplicate the items.

## `receipts-import.csv`

Upload at **`/stock/import`** as an active user.

- Records five receipts against existing items at existing locations.
- Location names are unique, so no `location_id` column is needed.
- Staff accounts must be assigned to `begumpur`, `rohini`, or `shadipur` for the
  corresponding rows; managers can import anywhere.
- Receipts are permanent ledger movements. They cannot be edited or deleted, so
  only upload this file if you want those stock increases recorded.

## Seeing per-row failures

Both imports continue after a failed row and report the row number and reason. To
try it safely, copy a file and change one row:

- Item import: set its `category` to `Unknown` or reuse an existing SKU.
- Receipt import: use a missing SKU, a missing location, or a quantity of `0`.

The other valid rows still import.
