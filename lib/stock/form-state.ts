import type { movementFields } from "../validations/stock.ts";

export type MovementValues = Record<(typeof movementFields)[number], string>;
export type MovementState = {
  values: MovementValues;
  errors: Partial<Record<keyof MovementValues, string[]>> | null;
  error: string | null;
  message: string | null;
};
export function initialMovementState(itemId: string, requestId: string): MovementState {
  return {
    values: { itemId, requestId, kind: "RECEIPT", quantity: "", locationId: "",
      sourceLocationId: "", destinationLocationId: "", reason: "" },
    errors: null, error: null, message: null,
  };
}
