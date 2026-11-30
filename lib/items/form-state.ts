import type { ItemInput } from "../validations/items.ts";

export type ItemState = {
  values: ItemInput;
  errors: Partial<Record<keyof ItemInput | "itemId", string[]>> | null;
  error: string | null;
  message: string | null;
  savedId: string | null;
};
export const emptyItemValues: ItemInput = {
  sku: "", name: "", description: "", unitOfMeasure: "", reorderLevel: "0", categoryId: "",
};
export const initialItemState: ItemState = {
  values: emptyItemValues, errors: null, error: null, message: null, savedId: null,
};
