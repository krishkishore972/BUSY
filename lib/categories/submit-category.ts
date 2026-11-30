import { managerAccessError, type IdentifiedActor } from "../authorization.ts";
import { categorySchema, editCategorySchema, type CategoryInput } from "../validations/categories.ts";
import { CategoryError } from "./errors.ts";
import type { CategoryState } from "./form-state.ts";

export async function submitCategory(
  operation: "create" | "edit",
  formData: FormData,
  dependencies: {
    getActor: () => Promise<IdentifiedActor>;
    change: (managerId: string, input: CategoryInput, categoryId?: string) =>
      Promise<{ id: string; name: string }>;
  },
): Promise<CategoryState> {
  const rawName = formData.get("name");
  const state: CategoryState = {
    values: { name: typeof rawName === "string" ? rawName : "" },
    errors: null, error: null, message: null, success: false,
  };
  try {
    const actor = await dependencies.getActor();
    const denied = managerAccessError(actor);
    if (denied || !actor) return { ...state, error: denied?.message ?? "Authentication required." };
    const input = operation === "edit"
      ? { name: rawName, categoryId: formData.get("categoryId") }
      : { name: rawName };
    const parsed = (operation === "edit" ? editCategorySchema : categorySchema).safeParse(input);
    if (!parsed.success) return { ...state, errors: parsed.error.flatten().fieldErrors };
    const categoryId = "categoryId" in parsed.data && typeof parsed.data.categoryId === "string"
      ? parsed.data.categoryId : undefined;
    const saved = await dependencies.change(actor.id, { name: parsed.data.name }, categoryId);
    return {
      values: { name: operation === "edit" ? saved.name : "" },
      errors: null, error: null, success: true,
      message: `${operation === "edit" ? "Updated" : "Created"} category: ${saved.name}.`,
    };
  } catch (error) {
    if (error instanceof CategoryError) {
      return error.code === "DUPLICATE"
        ? { ...state, errors: { name: [error.message] } }
        : { ...state, error: error.message };
    }
    return { ...state, error: "Unable to save the category. Please try again." };
  }
}
