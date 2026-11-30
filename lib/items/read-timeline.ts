import type { Prisma } from "../../generated/prisma/client.ts";
import { readPage } from "../pagination.ts";

// Call only from guarded item queries; count and rows share their transaction.
export function readItemTimeline(tx: Prisma.TransactionClient, itemId: string, requestedPage: unknown) {
  return readPage(requestedPage, {
    count: () => tx.itemEvent.count({ where: { itemId } }),
    findPage: (skip, take) => tx.itemEvent.findMany({
      where: { itemId }, skip, take, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: { actor: { select: { name: true } } },
    }),
  });
}
export type ItemTimelinePage = Awaited<ReturnType<typeof readItemTimeline>>;
