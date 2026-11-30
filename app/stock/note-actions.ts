"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getActiveUser } from "@/app/lib/session";
import { addItemNote } from "@/lib/items/add-note";
import { submitItemNote } from "@/lib/items/submit-note";
import type { ItemNoteState } from "@/lib/items/note-state";

export async function addItemNoteAction(_previous: ItemNoteState, formData: FormData): Promise<ItemNoteState> {
  const state = await submitItemNote(formData, {
    getActor: () => getActiveUser(),
    addNote: (actorId, input) => addItemNote(prisma, actorId, input),
    nextNoteId: randomUUID,
  });
  if (state.savedItemId) {
    revalidatePath(`/stock/${state.savedItemId}`);
    revalidatePath(`/manager/items/${state.savedItemId}`);
  }
  return { values: state.values, errors: state.errors, error: state.error, message: state.message };
}
