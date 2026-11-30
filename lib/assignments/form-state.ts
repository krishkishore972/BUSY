import type { AssignmentInput } from "../validations/assignments.ts";

export type AssignmentState = {
  values: AssignmentInput;
  errors: Partial<Record<keyof AssignmentInput, string[]>> | null;
  error: string | null;
  message: string | null;
  success: boolean;
};

export const initialAssignmentState: AssignmentState = {
  values: { userId: "", locationId: "" },
  errors: null,
  error: null,
  message: null,
  success: false,
};
