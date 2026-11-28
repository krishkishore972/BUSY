import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(
    z.email({ error: "Enter a valid email address." }),
  ),
  // Login must preserve the exact password, not trim or apply signup policies.
  password: z.string().min(1, "Enter your password."),
});

export type LoginInput = z.infer<typeof loginSchema>;
