import { managerAccessError, type IdentifiedActor } from "../authorization.ts";
import { assignmentSchema, type AssignmentInput } from "../validations/assignments.ts";
import type { AssignmentOperation } from "./change-assignment.ts";
import { AssignmentError } from "./errors.ts";
import type { AssignmentState } from "./form-state.ts";

export async function submitAssignment(
  operation: AssignmentOperation,
  formData: FormData,
  dependencies: {
    getActor: () => Promise<IdentifiedActor>;
    change: (actorId: string, input: AssignmentInput, operation: AssignmentOperation) =>
      Promise<{ changed: boolean }>;
  },
): Promise<AssignmentState> {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const values = { userId: text("userId"), locationId: text("locationId") };
  const state: AssignmentState = { values, errors: null, error: null, message: null, success: false };
  try {
    const actor = await dependencies.getActor();
    const denied = managerAccessError(actor);
    if (denied || !actor) return { ...state, error: denied?.message ?? "Authentication required." };
    const parsed = assignmentSchema.safeParse({
      userId: formData.get("userId"), locationId: formData.get("locationId"),
    });
    if (!parsed.success) return { ...state, errors: parsed.error.flatten().fieldErrors };

    const result = await dependencies.change(actor.id, parsed.data, operation);
    return {
      ...state,
      values: { userId: "", locationId: "" },
      success: true,
      message: operation === "assign" ? "Staff member assigned to location."
        : result.changed ? "Assignment removed. The user and location were kept."
          : "This assignment was already removed.",
    };
  } catch (error) {
    if (error instanceof AssignmentError) {
      return error.field
        ? { ...state, errors: { [error.field]: [error.message] } }
        : { ...state, error: error.message };
    }
    return { ...state, error: "Unable to change the assignment. Please try again." };
  }
}
