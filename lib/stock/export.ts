import { Prisma } from "../../generated/prisma/client.ts";
import { normalizedQuantity } from "../validations/stock.ts";

export type StockExportRow = {
  sku: string;
  name: string;
  category: string;
  unit: string;
  reorderLevel: string;
  itemId: string;
  locationId: string;
  location: string;
  onHand: string;
  archived: boolean;
};

// One row per item/location pair, including archived items and zero balances.
// Transfers contribute an outgoing/incoming location effect and net to zero
// globally; issues subtract and adjustments use their signed quantity.
export const stockExportSql = Prisma.sql`
  WITH contributions AS (
    SELECT s."itemId", s."locationId" AS "locationId",
           CASE WHEN s."kind" = 'ISSUE' THEN -s."quantity" ELSE s."quantity" END AS delta
    FROM "stock_movement" s
    WHERE s."locationId" IS NOT NULL
    UNION ALL
    SELECT s."itemId", s."sourceLocationId", -s."quantity"
    FROM "stock_movement" s
    WHERE s."kind" = 'TRANSFER'
    UNION ALL
    SELECT s."itemId", s."destinationLocationId", s."quantity"
    FROM "stock_movement" s
    WHERE s."kind" = 'TRANSFER'
  ), totals AS (
    SELECT "itemId", "locationId", SUM(delta) AS quantity
    FROM contributions
    GROUP BY 1, 2
  )
  SELECT i."sku", i."name", c."name" AS category, i."unitOfMeasure" AS unit,
         i."reorderLevel"::text AS "reorderLevel", i."id" AS "itemId",
         l."id" AS "locationId", l."name" AS location,
         COALESCE(t.quantity, 0::numeric)::text AS "onHand",
         (i."archivedAt" IS NOT NULL) AS archived
  FROM "item" i
  JOIN "category" c ON c."id" = i."categoryId"
  CROSS JOIN "location" l
  LEFT JOIN totals t ON t."itemId" = i."id" AND t."locationId" = l."id"
  ORDER BY LOWER(i."name"), i."id", LOWER(l."name"), l."id"`;

export async function readStockExport(tx: Prisma.TransactionClient) {
  const rows = await tx.$queryRaw<StockExportRow[]>(stockExportSql);
  return rows.map((row) => ({
    ...row,
    reorderLevel: normalizedQuantity(row.reorderLevel),
    onHand: normalizedQuantity(row.onHand),
  }));
}

const header = [
  "sku", "name", "category", "unit_of_measure", "reorder_level",
  "item_id", "location_id", "location", "on_hand", "archived",
] as const;

// Always quote text cells. Prefix spreadsheet formula starts so user-controlled
// catalogue/location text cannot execute when the CSV is opened.
function textCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

function numberCell(value: string) {
  return /^-?\d+(?:\.\d+)?$/.test(value) ? value : textCell(value);
}

export function buildStockCsv(rows: StockExportRow[]) {
  const lines = [header.map(textCell).join(",")];
  for (const row of rows) {
    lines.push([
      textCell(row.sku), textCell(row.name), textCell(row.category), textCell(row.unit),
      numberCell(row.reorderLevel), textCell(row.itemId), textCell(row.locationId),
      textCell(row.location), numberCell(row.onHand), row.archived ? "true" : "false",
    ].join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}
