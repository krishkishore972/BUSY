import { z } from "zod";

export const categorySchema = z.strictObject({
  name: z.string().trim().min(1, "Enter a category name.").max(100, "Use at most 100 characters."),
});
export const editCategorySchema = categorySchema.extend({
  categoryId: z.uuid({ error: "That category is invalid. Reload and try again." }),
});
export type CategoryInput = z.infer<typeof categorySchema>;
export type EditCategoryInput = z.infer<typeof editCategorySchema>;
