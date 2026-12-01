import { Prisma } from "../../generated/prisma/client.ts";
import { readPage } from "../pagination.ts";
import { itemDiscoverySchema, escapeLike, type ItemDiscoveryFilters } from "../validations/item-discovery.ts";
import { normalizedQuantity } from "../validations/stock.ts";

export class DiscoveryFilterError extends Error {
  readonly field: "categoryId" | "locationId";
  constructor(field: DiscoveryFilterError["field"]) {
    super(field === "categoryId" ? "That category no longer exists. Choose another." : "That location no longer exists. Choose another.");
    this.field = field;
  }
}

type DiscoveryRow = {
  id: string; name: string; sku: string; categoryName: string;
  unitOfMeasure: string; reorderLevel: string; onHand: string; archivedAt: Date | null;
};

export function buildDiscoverySql(filters: ItemDiscoveryFilters) {
  filters = itemDiscoverySchema.parse(filters);
  const predicates: Prisma.Sql[] = [];
  if (filters.q) {
    const pattern = `%${escapeLike(filters.q)}%`;
    predicates.push(Prisma.sql`(i."name" ILIKE ${pattern} ESCAPE ${"\\"} OR i."sku" ILIKE ${pattern} ESCAPE ${"\\"})`);
  }
  if (filters.categoryId) predicates.push(Prisma.sql`i."categoryId" = ${filters.categoryId}::uuid`);
  if (filters.status !== "all") predicates.push(filters.status === "active"
    ? Prisma.sql`i."archivedAt" IS NULL` : Prisma.sql`i."archivedAt" IS NOT NULL`);
  const candidateWhere = predicates.length ? Prisma.sql`WHERE ${Prisma.join(predicates, " AND ")}` : Prisma.empty;
  const localScope = filters.locationId ? Prisma.sql`AND s."locationId" = ${filters.locationId}::uuid` : Prisma.empty;
  const sourceScope = filters.locationId ? Prisma.sql`AND s."sourceLocationId" = ${filters.locationId}::uuid` : Prisma.empty;
  const destinationScope = filters.locationId ? Prisma.sql`AND s."destinationLocationId" = ${filters.locationId}::uuid` : Prisma.empty;
  const cte = Prisma.sql`
    WITH candidates AS (
      SELECT i."id", i."name", i."sku", i."unitOfMeasure", i."reorderLevel", i."archivedAt",
             c."name" AS "categoryName"
      FROM "item" i JOIN "category" c ON c."id" = i."categoryId"
      ${candidateWhere}
    ), contributions AS (
      SELECT s."itemId", CASE WHEN s."kind" = 'ISSUE' THEN -s."quantity" ELSE s."quantity" END AS delta
      FROM "stock_movement" s JOIN candidates c ON c."id" = s."itemId"
      WHERE s."locationId" IS NOT NULL ${localScope}
      UNION ALL
      SELECT s."itemId", -s."quantity" FROM "stock_movement" s JOIN candidates c ON c."id" = s."itemId"
      WHERE s."kind" = 'TRANSFER' ${sourceScope}
      UNION ALL
      SELECT s."itemId", s."quantity" FROM "stock_movement" s JOIN candidates c ON c."id" = s."itemId"
      WHERE s."kind" = 'TRANSFER' ${destinationScope}
    ), totals AS (
      SELECT "itemId", SUM(delta) AS "onHand" FROM contributions GROUP BY "itemId"
    ), matched AS (
      SELECT c.*, COALESCE(t."onHand", 0::numeric) AS "onHand"
      FROM candidates c LEFT JOIN totals t ON t."itemId" = c."id"
      ${filters.lowStock === "true" ? Prisma.sql`WHERE COALESCE(t."onHand", 0::numeric) <= c."reorderLevel"` : Prisma.empty}
    )`;
  // Only constant, reviewed SQL fragments can become ORDER BY expressions.
  const fields = { name: Prisma.sql`LOWER(m."name")`, onHand: Prisma.sql`m."onHand"`, reorderLevel: Prisma.sql`m."reorderLevel"` };
  const direction = filters.direction === "desc" ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  return {
    count: Prisma.sql`${cte} SELECT COUNT(*)::text AS total FROM matched`,
    page: (skip: number, take: number) => Prisma.sql`${cte}
      SELECT m."id", m."name", m."sku", m."unitOfMeasure", m."archivedAt", m."categoryName",
             m."onHand"::text AS "onHand", m."reorderLevel"::text AS "reorderLevel"
      FROM matched m ORDER BY ${fields[filters.sort]} ${direction}, m."id" ASC
      LIMIT ${take} OFFSET ${skip}`,
  };
}

// Must run inside the guarded caller's repeatable-read transaction.
export async function readItemDiscovery(tx: Prisma.TransactionClient, untrusted: ItemDiscoveryFilters) {
  const filters = itemDiscoverySchema.parse(untrusted);
  if (filters.categoryId && !await tx.category.findUnique({ where: { id: filters.categoryId }, select: { id: true } })) {
    throw new DiscoveryFilterError("categoryId");
  }
  if (filters.locationId && !await tx.location.findUnique({ where: { id: filters.locationId }, select: { id: true } })) {
    throw new DiscoveryFilterError("locationId");
  }
  const sql = buildDiscoverySql(filters);
  const result = await readPage(filters.page, {
    count: async () => {
      const [row] = await tx.$queryRaw<{ total: string }[]>(sql.count);
      const total = Number(row.total);
      if (!Number.isSafeInteger(total) || total < 0) throw new RangeError("Catalogue count exceeds safe pagination limits.");
      return total;
    },
    findPage: (skip, take) => tx.$queryRaw<DiscoveryRow[]>(sql.page(skip, take)),
  });
  return { ...result, filters, rows: result.rows.map((row) => ({
    ...row, onHand: normalizedQuantity(row.onHand), reorderLevel: normalizedQuantity(row.reorderLevel),
  })) };
}
