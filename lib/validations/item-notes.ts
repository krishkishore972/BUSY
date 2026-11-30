import { z } from "zod";

export const itemNoteSchema = z.strictObject({
  itemId: z.uuid({ error: "Invalid item. Reload the page." }),
  noteId: z.uuid({ error: "Invalid note request. Reload the page." }),
  noteText: z.string().trim().min(1, "Enter a note.").max(2000, "Use at most 2,000 characters."),
});
export type ItemNoteInput = z.infer<typeof itemNoteSchema>;
