import type { Prisma } from "../../generated/prisma/client.ts";
import { readPage } from "../pagination.ts";
import { unitsToQuantity } from "../validations/stock.ts";
import { readGlobalStocks } from "./global-stock.ts";

const visible = { resolvedAt: null, dismissedAt: null, item: { archivedAt: null } };
export function readAlertCount(tx: Prisma.TransactionClient) {
  return tx.lowStockEpisode.count({ where: visible });
}
export async function readAlertPage(tx: Prisma.TransactionClient, requestedPage: unknown) {
  const page = await readPage(requestedPage, {
    count: () => readAlertCount(tx),
    findPage: (skip, take) => tx.lowStockEpisode.findMany({
      where: visible, skip, take, orderBy: [{ startedAt: "asc" }, { id: "asc" }],
      include: { item: { select: {
        id: true, name: true, sku: true, unitOfMeasure: true, reorderLevel: true,
        category: { select: { name: true } },
      } } },
    }),
  });
  const stocks = await readGlobalStocks(tx, page.rows.map((row) => row.itemId));
  return { ...page, rows: page.rows.map((row) => ({
    id: row.id, startedAt: row.startedAt, item: { ...row.item, reorderLevel: row.item.reorderLevel.toString() },
    onHand: unitsToQuantity(stocks.get(row.itemId) ?? BigInt(0)),
  })) };
}
