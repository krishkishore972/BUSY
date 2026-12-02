import { Prisma, type PrismaClient } from "../../generated/prisma/client.ts";
import { managerAccessError } from "../authorization.ts";
import { canonicalDecimal, itemFields, itemIdSchema, itemSchema, type ItemInput } from "../validations/items.ts";
import { ItemError } from "./errors.ts";
import { syncLowStockEpisode } from "../alerts/episodes.ts";

export type ItemCommand =
  | { operation: "create"; input: ItemInput }
  | { operation: "edit"; itemId: string; input: ItemInput }
  | { operation: "archive" | "restore"; itemId: string };

export async function changeItem(prisma: PrismaClient, actorId: string, command: ItemCommand) {
  if (command.operation !== "create") itemIdSchema.parse(command.itemId);
  const input = "input" in command ? itemSchema.parse(command.input) : undefined;
  const values = input ? { ...input, reorderLevel: canonicalDecimal(input.reorderLevel) } : undefined;
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "id" FROM "user" WHERE "id" = ${actorId}::uuid FOR UPDATE`;
      const actor = await tx.user.findUnique({ where: { id: actorId }, select: { role: true, isActive: true } });
      if (managerAccessError(actor)) throw new ItemError("FORBIDDEN");
      if (values && !await tx.category.findUnique({ where: { id: values.categoryId }, select: { id: true } })) {
        throw new ItemError("CATEGORY");
      }
      if (command.operation === "create" && values) {
        const item = await tx.item.create({ data: { ...values, createdById: actorId } });
        await tx.itemEvent.create({
          data: { itemId: item.id, actorId, kind: "CREATED", newValue: values, createdAt: new Date() },
        });
        await syncLowStockEpisode(tx, item.id);
        return { id: item.id, changed: true };
      }
      if (command.operation === "create") throw new Error("Missing validated values.");
      await tx.$executeRaw`SELECT "id" FROM "item" WHERE "id" = ${command.itemId}::uuid FOR UPDATE`;
      const item = await tx.item.findUnique({ where: { id: command.itemId } });
      if (!item) throw new ItemError("NOT_FOUND");
      if (command.operation === "edit" && values) {
        const previous = { ...item, reorderLevel: item.reorderLevel.toString() };
        const changes = itemFields.filter((field) => previous[field] !== values[field]);
        if (!changes.length) return { id: item.id, changed: false };
        await tx.item.update({ where: { id: item.id }, data: values });
        // CURRENT_TIMESTAMP is transaction-start time, which can precede a lock
        // wait. Stamp after the item lock so serialized changes stay in order.
        const createdAt = new Date();
        await tx.itemEvent.createMany({
          data: changes.map((field) => ({
            itemId: item.id, actorId, kind: "FIELD_CHANGED" as const, fieldName: field,
            oldValue: previous[field], newValue: values[field], createdAt,
          })),
        });
        if (changes.includes("reorderLevel")) await syncLowStockEpisode(tx, item.id);
      } else {
        const archive = command.operation === "archive";
        if (archive === (item.archivedAt !== null)) return { id: item.id, changed: false };
        const archivedAt = archive ? new Date() : null;
        await tx.item.update({ where: { id: item.id }, data: { archivedAt } });
        await tx.itemEvent.create({
          data: {
            itemId: item.id, actorId, kind: archive ? "ARCHIVED" : "RESTORED", fieldName: "archivedAt",
            oldValue: item.archivedAt?.toISOString() ?? Prisma.JsonNull,
            newValue: archivedAt?.toISOString() ?? Prisma.JsonNull,
            createdAt: new Date(),
          },
        });
        await syncLowStockEpisode(tx, item.id);
      }
      return { id: item.id, changed: true };
    }, { isolationLevel: "ReadCommitted", maxWait: 10_000, timeout: 30_000 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error) {
      if (error.code === "P2002") throw new ItemError("DUPLICATE");
      if (error.code === "P2003") throw new ItemError("CATEGORY");
      if (error.code === "P2025") throw new ItemError("NOT_FOUND");
    }
    throw error;
  }
}
