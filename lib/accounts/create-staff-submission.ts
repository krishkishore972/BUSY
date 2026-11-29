import type { CreateStaffState } from "../../app/staff/new/create-staff-state.ts";
import { createStaffSchema, type CreateStaffInput } from "../validations/accounts.ts";
import { staffCreationAccessError, type AccountActor } from "./permissions.ts";
import { AccountExistsError } from "./provision-account.ts";

export async function submitCreateStaff(
  formData: FormData,
  dependencies: {
    getActor: () => Promise<AccountActor>;
    createStaff: (input: CreateStaffInput) => Promise<{ name: string; email: string }>;
  },
): Promise<CreateStaffState> {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const values = { name: text("name"), email: text("email") };
  const state: CreateStaffState = { values, errors: null, error: null, createdStaff: null };
  try {
    // Re-authorize every action invocation, including stale/tampered forms.
    const denied = staffCreationAccessError(await dependencies.getActor());
    if (denied) return { ...state, error: denied.message };

    const parsed = createStaffSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (!parsed.success) {
      return { ...state, errors: parsed.error.flatten().fieldErrors };
    }
    const created = await dependencies.createStaff(parsed.data);
    return {
      values: { name: "", email: "" },
      errors: null,
      error: null,
      createdStaff: { name: created.name, email: created.email },
    };
  } catch (error) {
    if (error instanceof AccountExistsError) {
      return { ...state, errors: { email: ["An account already uses that email."] } };
    }
    return { ...state, error: "Unable to create the account. Please try again." };
  }
}
