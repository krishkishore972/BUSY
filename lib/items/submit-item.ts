import { managerAccessError, type IdentifiedActor } from "../authorization.ts";
import { itemFields, itemIdSchema, itemSchema, type ItemInput } from "../validations/items.ts";
import type { ItemCommand } from "./change-item.ts";
import { ItemError } from "./errors.ts";
import { initialItemState, type ItemState } from "./form-state.ts";

export async function submitItem(
  operation: ItemCommand["operation"], formData: FormData,
  dependencies: {
    getActor: () => Promise<IdentifiedActor>;
    change: (actorId: string, command: ItemCommand) => Promise<{ id: string; changed: boolean }>;
  },
): Promise<ItemState> {
  const raw = Object.fromEntries(itemFields.map((field) => [field, formData.get(field)]));
  const values = Object.fromEntries(itemFields.map((field) =>
    [field, typeof raw[field] === "string" ? raw[field] : ""])) as ItemInput;
  const state: ItemState = { ...initialItemState, values };
  let stage: "session" | "validation" | "mutation" = "session";
  try {
    const actor = await dependencies.getActor();
    const denied = managerAccessError(actor);
    if (denied || !actor) return { ...state, error: denied?.message ?? "Authentication required." };
    stage = "validation";
    const id = itemIdSchema.safeParse(formData.get("itemId"));
    if (operation !== "create" && !id.success) {
      return { ...state, errors: { itemId: id.error.issues.map((issue) => issue.message) } };
    }
    let command: ItemCommand;
    if (operation === "create" || operation === "edit") {
      const parsed = itemSchema.safeParse(raw);
      if (!parsed.success) return { ...state, errors: parsed.error.flatten().fieldErrors };
      command = operation === "create" ? { operation, input: parsed.data }
        : { operation, itemId: id.data!, input: parsed.data };
    } else {
      command = { operation, itemId: id.data! };
    }
    stage = "mutation";
    const result = await dependencies.change(actor.id, command);
    return {
      ...state, values: "input" in command ? command.input : values, savedId: result.id,
      message: !result.changed ? "No changes needed." : ({
        create: "Item created.", edit: "Item updated.", archive: "Item archived.", restore: "Item restored.",
      }[operation]),
    };
  } catch (error) {
    if (error instanceof ItemError) {
      if (error.code === "DUPLICATE") return { ...state, errors: { sku: [error.message] } };
      if (error.code === "CATEGORY") return { ...state, errors: { categoryId: [error.message] } };
      return { ...state, error: error.message };
    }
    // Server diagnostics only. Raw messages/stacks can contain SQL parameters,
    // connection strings or submitted values, so log only bounded classifications.
    const code = typeof error === "object" && error !== null && "code" in error
      && typeof error.code === "string" && /^P\d{4}$/.test(error.code) ? error.code : undefined;
    const kind = error instanceof TypeError ? "TypeError"
      : error instanceof Error ? "Error" : "Unknown";
    console.error("[items] Unexpected submission failure", { operation, stage, kind, code });
    return { ...state, error: "Unable to save the item. Please try again." };
  }
}
