import type { PrismaClient, StockMovement } from "../../generated/prisma/client.ts";
import { movementSchema, quantityUnits, type MovementInput } from "../validations/stock.ts";
import { readStockBalances } from "./balances.ts";
import { StockError } from "./errors.ts";
import { syncLowStockEpisode } from "../alerts/episodes.ts";

function replay(existing: StockMovement, actorId: string, input: MovementInput) {
  if (existing.recordedById !== actorId || existing.itemId !== input.itemId
    || existing.kind !== input.kind || existing.quantity.toString() !== input.quantity
    || existing.locationId !== input.locationId || existing.sourceLocationId !== input.sourceLocationId
    || existing.destinationLocationId !== input.destinationLocationId || existing.reason !== input.reason) {
    throw new StockError("CONFLICT");
  }
  return { id: existing.id, itemId: existing.itemId, replayed: true };
}

export async function recordMovement(prisma: PrismaClient, actorId: string, untrusted: MovementInput) {
  const input = movementSchema.parse(untrusted);
  // Only known rolled-back conflicts are retried, never uncertain network failures.
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT "id" FROM "user" WHERE "id" = ${actorId}::uuid FOR UPDATE`;
        const actor = await tx.user.findUnique({ where: { id: actorId }, select: { isActive: true, role: true } });
        if (!actor?.isActive) throw new StockError("AUTH");
        if (actor.role !== "MANAGER" && actor.role !== "STAFF") throw new StockError("FORBIDDEN");
        const existing = await tx.stockMovement.findUnique({ where: { requestId: input.requestId } });
        if (existing) return replay(existing, actorId, input);
        await tx.$executeRaw`SELECT "id" FROM "item" WHERE "id" = ${input.itemId}::uuid FOR UPDATE`;
        const item = await tx.item.findUnique({ where: { id: input.itemId }, select: { archivedAt: true } });
        if (!item) throw new StockError("ITEM");
        // Another actor may have committed this request while we waited on item.
        const committed = await tx.stockMovement.findUnique({ where: { requestId: input.requestId } });
        if (committed) return replay(committed, actorId, input);
        if (item.archivedAt) throw new StockError("ARCHIVED");
        const locations = input.kind === "TRANSFER"
          ? [input.sourceLocationId!, input.destinationLocationId!] : [input.locationId!];
        if (await tx.location.count({ where: { id: { in: locations } } }) !== locations.length) throw new StockError("LOCATION");
        if (actor.role === "STAFF") {
          if (input.kind === "ADJUSTMENT") throw new StockError("FORBIDDEN");
          const assigned = await tx.locationAssignment.count({ where: { userId: actorId, locationId: { in: locations } } });
          if (assigned !== locations.length) throw new StockError("FORBIDDEN");
        }
        const balances = await readStockBalances(tx, input.itemId);
        const quantity = quantityUnits(input.quantity);
        const current = (id: string) => balances.get(id) ?? BigInt(0);
        if (input.kind === "TRANSFER") {
          if (current(input.sourceLocationId!) - quantity < BigInt(0)
            || current(input.destinationLocationId!) + quantity < BigInt(0)) throw new StockError("INSUFFICIENT");
        } else {
          const after = input.kind === "ISSUE" ? current(input.locationId!) - quantity
            : current(input.locationId!) + quantity;
          if (after < BigInt(0)) throw new StockError("INSUFFICIENT");
        }
        const movement = await tx.stockMovement.create({
          data: { ...input, recordedById: actorId, recordedAt: new Date() },
          select: { id: true, itemId: true },
        });
        await syncLowStockEpisode(tx, input.itemId);
        return { ...movement, replayed: false };
      }, { isolationLevel: "ReadCommitted", maxWait: 10_000, timeout: 30_000 });
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
      if (attempt < 2 && (code === "P2034" || code === "P2002")) continue;
      if (code === "P2003") throw new StockError("LOCATION");
      throw error;
    }
  }
}
