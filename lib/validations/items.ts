import { z } from "zod";

export const itemFields = ["sku", "name", "description", "unitOfMeasure", "reorderLevel", "categoryId"] as const;
export const itemSchema = z.strictObject({
  sku: z.string().trim().min(1, "Enter a SKU.").max(100, "Use at most 100 characters."),
  name: z.string().trim().min(1, "Enter an item name.").max(200, "Use at most 200 characters."),
  description: z.string().trim().max(2_000, "Use at most 2,000 characters."),
  unitOfMeasure: z.string().trim().min(1, "Enter a unit.").max(100, "Use at most 100 characters."),
  reorderLevel: z.string().trim().regex(/^\d{1,15}(?:\.\d{1,3})?$/,
    "Use a non-negative decimal with at most 15 integer and 3 decimal digits."),
  categoryId: z.uuid({ error: "Choose a valid category." }),
});
export const itemIdSchema = z.uuid({ error: "Invalid item. Reload and try again." });
export type ItemInput = z.infer<typeof itemSchema>;

// String-only normalization: never convert exact database decimals through Number.
export function canonicalDecimal(value: string) {
  const [integer, fraction = ""] = value.split(".");
  const tail = fraction.replace(/0+$/, "");
  return `${integer.replace(/^0+(?=\d)/, "")}${tail ? `.${tail}` : ""}`;
}
