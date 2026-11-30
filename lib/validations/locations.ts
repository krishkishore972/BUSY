import { z } from "zod";

export const createLocationSchema = z.strictObject({
  name: z.string().trim().min(1, "Enter a location name.").max(100, "Use at most 100 characters."),
  description: z.string().trim().max(2_000, "Use at most 2,000 characters.")
    .nullish().transform((value) => value || null),
});

export type CreateLocationInput = z.infer<typeof createLocationSchema>;

export const locationPageSchema = z.coerce.number().int().min(1).max(1_000_000).catch(1);
