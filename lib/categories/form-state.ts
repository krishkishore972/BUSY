import type { CategoryInput, EditCategoryInput } from "../validations/categories.ts";

export type CategoryState = {
  values: CategoryInput;
  errors: Partial<Record<keyof EditCategoryInput, string[]>> | null;
  error: string | null;
  message: string | null;
  success: boolean;
};

export const initialCategoryState: CategoryState = {
  values: { name: "" }, errors: null, error: null, message: null, success: false,
};
