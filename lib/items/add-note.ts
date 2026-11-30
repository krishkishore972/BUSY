import type { PrismaClient, ItemEvent } from "../../generated/prisma/client.ts";
import { itemNoteSchema, type ItemNoteInput } from "../validations/item-notes.ts";

export class ItemNoteError extends Error {
  readonly code: "AUTH" | "NOT_FOUND" | "CONFLICT";
  constructor(code: ItemNoteError["code"]) {
    super({
      AUTH: "An active staff or manager account is required. Please sign in again.",
      NOT_FOUND: "That item no longer exists. Reload the page.",
      CONFLICT: "This note request was already used. Reload before submitting a different note.",
    }[code]);
    this.code = code;
  }
}

function replay(event: ItemEvent, actorId: string, input: ItemNoteInput) {
  if (event.kind !== "NOTE" || event.itemId !== input.itemId
    || event.actorId !== actorId || event.noteText !== input.noteText) throw new ItemNoteError("CONFLICT");
  return { id: event.id, itemId: event.itemId, replayed: true };
}

export async function addItemNote(prisma: PrismaClient, actorId: string, untrusted: ItemNoteInput) {
  const input = itemNoteSchema.parse(untrusted);
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT "id" FROM "user" WHERE "id" = ${actorId}::uuid FOR UPDATE`;
        const actor = await tx.user.findUnique({ where: { id: actorId }, select: { role: true, isActive: true } });
        if (!actor?.isActive || (actor.role !== "STAFF" && actor.role !== "MANAGER")) throw new ItemNoteError("AUTH");
        const existing = await tx.itemEvent.findUnique({ where: { id: input.noteId } });
        if (existing) return replay(existing, actorId, input);
        await tx.$executeRaw`SELECT "id" FROM "item" WHERE "id" = ${input.itemId}::uuid FOR UPDATE`;
        if (!await tx.item.findUnique({ where: { id: input.itemId }, select: { id: true } })) {
          throw new ItemNoteError("NOT_FOUND");
        }
        const committed = await tx.itemEvent.findUnique({ where: { id: input.noteId } });
        if (committed) return replay(committed, actorId, input);
        const event = await tx.itemEvent.create({
          data: { id: input.noteId, itemId: input.itemId, actorId, kind: "NOTE",
            noteText: input.noteText, createdAt: new Date() },
          select: { id: true, itemId: true },
        });
        return { ...event, replayed: false };
      }, { isolationLevel: "ReadCommitted", maxWait: 10_000, timeout: 30_000 });
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
      if (attempt < 2 && (code === "P2002" || code === "P2034")) continue;
      if (code === "P2025" || code === "P2003") throw new ItemNoteError("NOT_FOUND");
      throw error;
    }
  }
}
