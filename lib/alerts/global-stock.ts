import type { Prisma } from "../../generated/prisma/client.ts";
import { quantityUnits } from "../validations/stock.ts";

export async function readGlobalStocks(tx: Prisma.TransactionClient, itemIds: string[]) {
  const quantities = new Map<string, bigint>();
  if (!itemIds.length) return quantities;
  const rows = await tx.stockMovement.groupBy({
    by: ["itemId", "kind"], where: { itemId: { in: itemIds }, kind: { not: "TRANSFER" } },
    _sum: { quantity: true },
  });
  for (const row of rows) {
    const value = quantityUnits(row._sum.quantity?.toFixed(3) ?? "0");
    quantities.set(row.itemId, (quantities.get(row.itemId) ?? BigInt(0)) + (row.kind === "ISSUE" ? -value : value));
  }
  return quantities;
}
