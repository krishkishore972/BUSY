import { z } from "zod";
import { loginSchema } from "./auth.ts";

export const createStaffSchema = z.strictObject({
  name: z.string().trim().min(1, "Enter a name.").max(100),
  email: loginSchema.shape.email,
  password: z.string().min(8).max(128),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;

export const bootstrapManagerSchema = createStaffSchema.extend({
  databaseURL: z.string().min(1),
  authSecret: z.string().min(32),
  authURL: z.url(),
});
