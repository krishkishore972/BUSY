import { z } from "zod";

export const assignmentSchema = z.strictObject({
  userId: z.uuid({ error: "Select a staff member." }),
  locationId: z.uuid({ error: "Select a location." }),
});

export type AssignmentInput = z.infer<typeof assignmentSchema>;
