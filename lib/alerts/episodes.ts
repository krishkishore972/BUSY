import type { Prisma } from "../../generated/prisma/client.ts";
import { quantityUnits } from "../validations/stock.ts";
import { readGlobalStocks } from "./global-stock.ts";

export function episodeTransition(low: boolean, hasOpenEpisode: boolean) {
  return low ? hasOpenEpisode ? "keep" : "open" : hasOpenEpisode ? "resolve" : "keep";
}

// Caller holds the Item row lock (or just inserted it), in its mutation transaction.
// Never call this from a read page: a recovery/drop must be captured at write time.
export async function syncLowStockEpisode(tx: Prisma.TransactionClient, itemId: string) {
  const item = await tx.item.findUniqueOrThrow({
    where: { id: itemId }, select: { archivedAt: true, reorderLevel: true },
  });
  const open = await tx.lowStockEpisode.findFirst({ where: { itemId, resolvedAt: null }, select: { id: true } });
  const quantity = item.archivedAt ? BigInt(0) : (await readGlobalStocks(tx, [itemId])).get(itemId) ?? BigInt(0);
  const low = item.archivedAt === null && quantity <= quantityUnits(item.reorderLevel.toFixed(3));
  const transition = episodeTransition(low, !!open);
  if (transition === "open") {
    await tx.lowStockEpisode.create({ data: { itemId, startedAt: new Date() } });
  } else if (transition === "resolve" && open) {
    await tx.lowStockEpisode.update({ where: { id: open.id }, data: { resolvedAt: new Date() } });
  }
}
