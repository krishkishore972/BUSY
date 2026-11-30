import type { IdentifiedActor } from "../authorization.ts";
import { movementFields, movementSchema, type MovementInput } from "../validations/stock.ts";
import type { MovementState, MovementValues } from "./form-state.ts";
import { StockError } from "./errors.ts";

export async function submitMovement(formData: FormData, dependencies: {
  getActor: () => Promise<IdentifiedActor>;
  record: (actorId: string, input: MovementInput) => Promise<{ id: string; itemId: string; replayed: boolean }>;
  nextRequestId: () => string;
}): Promise<MovementState & { savedItemId?: string }> {
  const raw = Object.fromEntries(movementFields.map((field) => [field, formData.get(field)]));
  const values = Object.fromEntries(movementFields.map((field) =>
    [field, typeof raw[field] === "string" ? raw[field] : ""])) as MovementValues;
  const state: MovementState = { values, errors: null, error: null, message: null };
  let stage = "session";
  try {
    const actor = await dependencies.getActor();
    if (!actor?.isActive) throw new StockError("AUTH");
    stage = "validation";
    const optional = (key: keyof MovementValues) => raw[key] === "" || raw[key] === null ? null : raw[key];
    const parsed = movementSchema.safeParse({
      ...raw, locationId: optional("locationId"), sourceLocationId: optional("sourceLocationId"),
      destinationLocationId: optional("destinationLocationId"), reason: optional("reason"),
    });
    if (!parsed.success) return { ...state, errors: parsed.error.flatten().fieldErrors };
    stage = "record";
    const saved = await dependencies.record(actor.id, parsed.data);
    return {
      ...state, values: { ...values, quantity: "", reason: "", requestId: dependencies.nextRequestId() },
      savedItemId: saved.itemId,
      message: saved.replayed ? "This movement was already recorded. No duplicate was added." : "Movement recorded.",
    };
  } catch (error) {
    if (error instanceof StockError) return { ...state, error: error.message };
    const code = typeof error === "object" && error !== null && "code" in error
      && typeof error.code === "string" && /^P\d{4}$/.test(error.code) ? error.code : undefined;
    console.error("[stock] Unexpected movement failure", { stage, code });
    return { ...state, error: "Unable to confirm this movement. Retry with the same form to avoid duplicates." };
  }
}
