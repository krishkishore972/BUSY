import { Prisma } from "../../generated/prisma/client.ts";
import { normalizedQuantity } from "../validations/stock.ts";
import { BUSINESS_TIME_ZONE, reportingWindowSql, type ReportingWindow } from "./reporting-window.ts";

type RawHeadlines = { activeItems: string; lowStockItems: string; movementsToday: string; distinctItemsThisWeek: string };
export type StockBreakdown = { id: string; name: string; unit: string | null; quantity: string };
type WeeklyRow = { unit: string; week: string; receipts: string; issues: string };
export type WeeklySeries = { unit: string; weeks: { week: string; receipts: string; issues: string }[] };

// One reviewed expression for current global stock: transfers net to zero.
const activeGlobalStock = Prisma.sql`
  WITH active_items AS (SELECT "id", "categoryId", "unitOfMeasure", "reorderLevel" FROM "item" WHERE "archivedAt" IS NULL),
  totals AS (
    SELECT s."itemId", SUM(CASE WHEN s."kind" = 'ISSUE' THEN -s."quantity" ELSE s."quantity" END) AS quantity
    FROM "stock_movement" s JOIN active_items i ON i."id" = s."itemId"
    WHERE s."kind" <> 'TRANSFER' GROUP BY s."itemId"
  )`;

export function dashboardQueries(window: ReportingWindow, asOf: Date) {
  return {
    headlines: Prisma.sql`${activeGlobalStock}
      SELECT (SELECT COUNT(*) FROM active_items)::text AS "activeItems",
        (SELECT COUNT(*) FROM active_items i LEFT JOIN totals t ON t."itemId" = i."id"
         WHERE COALESCE(t.quantity, 0::numeric) <= i."reorderLevel")::text AS "lowStockItems",
        (SELECT COUNT(*) FROM "stock_movement" WHERE "recordedAt" >= ${window.dayStart}::timestamptz
          AND "recordedAt" < ${asOf.toISOString()}::timestamptz)::text AS "movementsToday",
        (SELECT COUNT(DISTINCT "itemId") FROM "stock_movement" WHERE "recordedAt" >= ${window.weekStart}::timestamptz
          AND "recordedAt" < ${asOf.toISOString()}::timestamptz)::text AS "distinctItemsThisWeek"`,
    categories: Prisma.sql`${activeGlobalStock}
      SELECT c."id", c."name", i."unitOfMeasure" AS unit,
             COALESCE(SUM(COALESCE(t.quantity, 0::numeric)), 0::numeric)::text AS quantity
      FROM "category" c LEFT JOIN active_items i ON i."categoryId" = c."id"
      LEFT JOIN totals t ON t."itemId" = i."id"
      GROUP BY c."id", c."name", i."unitOfMeasure"
      ORDER BY LOWER(c."name"), c."id", i."unitOfMeasure" NULLS FIRST`,
    locations: Prisma.sql`
      WITH effects AS (
        SELECT s."locationId" AS location_id, i."unitOfMeasure" AS unit,
          CASE WHEN s."kind" = 'ISSUE' THEN -s."quantity" ELSE s."quantity" END AS quantity
        FROM "stock_movement" s JOIN "item" i ON i."id" = s."itemId" AND i."archivedAt" IS NULL
        WHERE s."locationId" IS NOT NULL
        UNION ALL
        SELECT s."sourceLocationId", i."unitOfMeasure", -s."quantity"
        FROM "stock_movement" s JOIN "item" i ON i."id" = s."itemId" AND i."archivedAt" IS NULL
        WHERE s."kind" = 'TRANSFER'
        UNION ALL
        SELECT s."destinationLocationId", i."unitOfMeasure", s."quantity"
        FROM "stock_movement" s JOIN "item" i ON i."id" = s."itemId" AND i."archivedAt" IS NULL
        WHERE s."kind" = 'TRANSFER'
      )
      SELECT l."id", l."name", e.unit, COALESCE(SUM(e.quantity), 0::numeric)::text AS quantity
      FROM "location" l LEFT JOIN effects e ON e.location_id = l."id"
      GROUP BY l."id", l."name", e.unit ORDER BY LOWER(l."name"), l."id", e.unit NULLS FIRST`,
    weekly: Prisma.sql`
      WITH weeks AS (
        SELECT week FROM generate_series(${window.weeks[0]}::date::timestamp,
          ${window.weekLabel}::date::timestamp, interval '1 week') AS week
      ), volumes AS (
        SELECT i."unitOfMeasure" AS unit,
               date_trunc('week', s."recordedAt" AT TIME ZONE ${BUSINESS_TIME_ZONE}) AS week,
               SUM(CASE WHEN s."kind" = 'RECEIPT' THEN s."quantity" ELSE 0::numeric END) AS receipts,
               SUM(CASE WHEN s."kind" = 'ISSUE' THEN s."quantity" ELSE 0::numeric END) AS issues
        FROM "stock_movement" s JOIN "item" i ON i."id" = s."itemId"
        WHERE s."kind" IN ('RECEIPT', 'ISSUE') AND s."recordedAt" >= ${window.chartStart}::timestamptz
          AND s."recordedAt" < ${asOf.toISOString()}::timestamptz
        -- Repeating the timezone expression would introduce a different bound
        -- parameter; group the selected expressions themselves instead.
        GROUP BY 1, 2
      ), units AS (SELECT DISTINCT unit FROM volumes)
      SELECT u.unit, to_char(w.week, 'YYYY-MM-DD') AS week,
             COALESCE(v.receipts, 0::numeric)::text AS receipts,
             COALESCE(v.issues, 0::numeric)::text AS issues
      FROM units u CROSS JOIN weeks w LEFT JOIN volumes v ON v.unit = u.unit AND v.week = w.week
      ORDER BY u.unit, w.week`,
  };
}

function safeCount(value: string) {
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("Dashboard count exceeds safe display limits.");
  return count;
}

// Guard and repeatable-read transaction belong to the server query caller.
export async function readDashboard(tx: Prisma.TransactionClient, reference = new Date()) {
  const asOf = new Date(reference.getTime());
  const [window] = await tx.$queryRaw<ReportingWindow[]>(reportingWindowSql(asOf));
  const sql = dashboardQueries(window, asOf);
  // One interactive transaction = one pg connection; no overlapping Promise.all.
  const [headlines] = await tx.$queryRaw<RawHeadlines[]>(sql.headlines);
  const categories = await tx.$queryRaw<StockBreakdown[]>(sql.categories);
  const locations = await tx.$queryRaw<StockBreakdown[]>(sql.locations);
  const weeklyRows = await tx.$queryRaw<WeeklyRow[]>(sql.weekly);
  const series = new Map<string, WeeklySeries>();
  for (const row of weeklyRows) {
    const group = series.get(row.unit) ?? { unit: row.unit, weeks: [] };
    group.weeks.push({ week: row.week, receipts: normalizedQuantity(row.receipts), issues: normalizedQuantity(row.issues) });
    series.set(row.unit, group);
  }
  const normalize = (rows: StockBreakdown[]) => rows.map((row) => ({ ...row, quantity: normalizedQuantity(row.quantity) }));
  return {
    asOf, timeZone: BUSINESS_TIME_ZONE, window,
    headlines: {
      activeItems: safeCount(headlines.activeItems), lowStockItems: safeCount(headlines.lowStockItems),
      movementsToday: safeCount(headlines.movementsToday), distinctItemsThisWeek: safeCount(headlines.distinctItemsThisWeek),
    },
    categories: normalize(categories), locations: normalize(locations), series: [...series.values()],
  };
}
export type DashboardReport = Awaited<ReturnType<typeof readDashboard>>;
