import type { CreateStaffInput } from "@/lib/validations/accounts";

export type CreateStaffState = {
  values: Pick<CreateStaffInput, "name" | "email">;
  errors: Partial<Record<keyof CreateStaffInput, string[]>> | null;
  error: string | null;
  createdStaff: Pick<CreateStaffInput, "name" | "email"> | null;
};

export const initialCreateStaffState: CreateStaffState = {
  values: { name: "", email: "" },
  errors: null,
  error: null,
  createdStaff: null,
};
