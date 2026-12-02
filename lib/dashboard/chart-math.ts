import { quantityUnits } from "../validations/stock.ts";

export function maximumVolume(weeks: { receipts: string; issues: string }[]) {
  let maximum = BigInt(0);
  for (const week of weeks) {
    for (const value of [week.receipts, week.issues]) {
      const quantity = quantityUnits(value);
      if (quantity > maximum) maximum = quantity;
    }
  }
  return maximum;
}
export function volumeBarHeight(value: string, maximum: bigint) {
  if (maximum <= BigInt(0)) return 0;
  const units = quantityUnits(value);
  if (units <= BigInt(0)) return 0;
  // Convert only a bounded graphic coordinate, never the underlying stock.
  const height = Number((units * BigInt(120)) / maximum);
  return Math.min(120, Math.max(1, height));
}
