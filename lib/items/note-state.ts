import type { ItemNoteInput } from "../validations/item-notes.ts";

export type ItemNoteState = {
  values: ItemNoteInput;
  errors: Partial<Record<keyof ItemNoteInput, string[]>> | null;
  error: string | null;
  message: string | null;
};
export function initialItemNoteState(itemId: string, noteId: string): ItemNoteState {
  return { values: { itemId, noteId, noteText: "" }, errors: null, error: null, message: null };
}
