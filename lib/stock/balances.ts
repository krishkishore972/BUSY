import type { Prisma } from "../../generated/prisma/client.ts";
import { quantityUnits } from "../validations/stock.ts";

// The same grouped query feeds write validation and the stock-position UI.
export async function readStockBalances(tx: Prisma.TransactionClient, itemId: string) {
  // Interactive transactions share one pg connection. Await each query before
  // starting the next; overlapping client.query calls are deprecated by pg.
  const local = await tx.stockMovement.groupBy({
    by: ["locationId", "kind"], where: { itemId, locationId: { not: null } }, _sum: { quantity: true },
  });
  const outgoing = await tx.stockMovement.groupBy({
    by: ["sourceLocationId"], where: { itemId, kind: "TRANSFER" }, _sum: { quantity: true },
  });
  const incoming = await tx.stockMovement.groupBy({
    by: ["destinationLocationId"], where: { itemId, kind: "TRANSFER" }, _sum: { quantity: true },
  });
  const balances = new Map<string, bigint>();
  const add = (id: string | null, quantity: Prisma.Decimal | null, subtract = false) => {
    if (!id || !quantity) return;
    const current = balances.get(id) ?? BigInt(0);
    const units = quantityUnits(quantity.toFixed(3));
    balances.set(id, subtract ? current - units : current + units);
  };
  for (const row of local) add(row.locationId, row._sum.quantity, row.kind === "ISSUE");
  for (const row of outgoing) add(row.sourceLocationId, row._sum.quantity, true);
  for (const row of incoming) add(row.destinationLocationId, row._sum.quantity);
  return balances;
}
