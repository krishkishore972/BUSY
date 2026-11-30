import type { IdentifiedActor } from "../authorization.ts";
import { itemNoteSchema, type ItemNoteInput } from "../validations/item-notes.ts";
import { ItemNoteError } from "./add-note.ts";
import type { ItemNoteState } from "./note-state.ts";

export async function submitItemNote(formData: FormData, dependencies: {
  getActor: () => Promise<IdentifiedActor>;
  addNote: (actorId: string, input: ItemNoteInput) => Promise<{ id: string; itemId: string; replayed: boolean }>;
  nextNoteId: () => string;
}): Promise<ItemNoteState & { savedItemId?: string }> {
  const raw = { itemId: formData.get("itemId"), noteId: formData.get("noteId"), noteText: formData.get("noteText") };
  const text = (value: unknown) => typeof value === "string" ? value : "";
  const state: ItemNoteState = {
    values: { itemId: text(raw.itemId), noteId: text(raw.noteId), noteText: text(raw.noteText) },
    errors: null, error: null, message: null,
  };
  let stage = "session";
  try {
    const actor = await dependencies.getActor();
    if (!actor?.isActive || (actor.role !== "STAFF" && actor.role !== "MANAGER")) throw new ItemNoteError("AUTH");
    stage = "validation";
    const parsed = itemNoteSchema.safeParse(raw);
    if (!parsed.success) return { ...state, errors: parsed.error.flatten().fieldErrors };
    stage = "insert";
    const saved = await dependencies.addNote(actor.id, parsed.data);
    return {
      ...state, values: { itemId: saved.itemId, noteId: dependencies.nextNoteId(), noteText: "" },
      savedItemId: saved.itemId,
      message: saved.replayed ? "This note was already added. No duplicate was created." : "Note added permanently.",
    };
  } catch (error) {
    if (error instanceof ItemNoteError) return { ...state, error: error.message };
    const code = typeof error === "object" && error !== null && "code" in error
      && typeof error.code === "string" && /^P\d{4}$/.test(error.code) ? error.code : undefined;
    console.error("[item-notes] Unexpected submission failure", { stage, code });
    return { ...state, error: "Unable to confirm this note. Retry with the same form to avoid duplicates." };
  }
}
