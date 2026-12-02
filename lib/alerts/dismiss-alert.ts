import type { PrismaClient } from "../../generated/prisma/client.ts";
import { managerAccessError } from "../authorization.ts";
import { dismissAlertSchema } from "../validations/alerts.ts";

export class AlertError extends Error {
  readonly code: "FORBIDDEN" | "STALE";
  constructor(code: AlertError["code"]) {
    super(code === "FORBIDDEN" ? "An active manager account is required to dismiss alerts."
      : "This alert episode has ended or no longer exists. Reload to see current alerts.");
    this.code = code;
  }
}

export async function dismissAlert(prisma: PrismaClient, actorId: string, untrusted: { episodeId: string }) {
  const { episodeId } = dismissAlertSchema.parse(untrusted);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT "id" FROM "user" WHERE "id" = ${actorId}::uuid FOR UPDATE`;
    const actor = await tx.user.findUnique({ where: { id: actorId }, select: { role: true, isActive: true } });
    if (managerAccessError(actor)) throw new AlertError("FORBIDDEN");
    const initial = await tx.lowStockEpisode.findUnique({ where: { id: episodeId }, select: { itemId: true } });
    if (!initial) throw new AlertError("STALE");
    await tx.$executeRaw`SELECT "id" FROM "item" WHERE "id" = ${initial.itemId}::uuid FOR UPDATE`;
    const current = await tx.lowStockEpisode.findUnique({ where: { id: episodeId }, include: { item: { select: { archivedAt: true } } } });
    if (!current || current.resolvedAt || current.item.archivedAt) throw new AlertError("STALE");
    if (current.dismissedAt) return { changed: false };
    await tx.lowStockEpisode.update({
      where: { id: episodeId }, data: { dismissedAt: new Date(), dismissedById: actorId },
    });
    return { changed: true };
  }, { isolationLevel: "ReadCommitted", maxWait: 10_000, timeout: 30_000 });
}
