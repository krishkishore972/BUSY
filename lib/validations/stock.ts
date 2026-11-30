import { z } from "zod";

const thousand = BigInt(1000);
// Call only after the bounded decimal syntax has been validated.
export function quantityUnits(value: string) {
  const negative = value.startsWith("-");
  const [integer, fraction = ""] = (negative ? value.slice(1) : value).split(".");
  const units = BigInt(integer) * thousand + BigInt(fraction.padEnd(3, "0"));
  return negative ? -units : units;
}
export function normalizedQuantity(value: string) {
  return unitsToQuantity(quantityUnits(value));
}
export function unitsToQuantity(units: bigint) {
  const absolute = units < BigInt(0) ? -units : units;
  const fraction = (absolute % thousand).toString().padStart(3, "0").replace(/0+$/, "");
  return `${units < BigInt(0) ? "-" : ""}${absolute / thousand}${fraction ? `.${fraction}` : ""}`;
}
export const movementFields = ["requestId", "itemId", "kind", "quantity", "locationId",
  "sourceLocationId", "destinationLocationId", "reason"] as const;
export const movementSchema = z.strictObject({
  requestId: z.uuid({ error: "Invalid request. Reload the page." }),
  itemId: z.uuid({ error: "Choose a valid item." }),
  kind: z.enum(["RECEIPT", "ISSUE", "TRANSFER", "ADJUSTMENT"]),
  quantity: z.string().trim().regex(/^-?\d{1,15}(?:\.\d{1,3})?$/,
    "Use at most 15 integer and 3 decimal digits; no exponents.").transform(normalizedQuantity),
  locationId: z.uuid({ error: "Choose a valid location." }).nullable(),
  sourceLocationId: z.uuid({ error: "Choose a valid source." }).nullable(),
  destinationLocationId: z.uuid({ error: "Choose a valid destination." }).nullable(),
  reason: z.string().trim().max(2000, "Use at most 2,000 characters.").nullable(),
}).superRefine((value, ctx) => {
  const issue = (path: keyof typeof value, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  if (value.quantity === "0" || (value.kind !== "ADJUSTMENT" && value.quantity.startsWith("-"))) {
    issue("quantity", value.kind === "ADJUSTMENT" ? "Adjustment cannot be zero." : "Enter a positive quantity.");
  }
  if (value.kind === "TRANSFER") {
    if (!value.sourceLocationId) issue("sourceLocationId", "Choose a source location.");
    if (!value.destinationLocationId) issue("destinationLocationId", "Choose a destination location.");
    if (value.sourceLocationId && value.sourceLocationId === value.destinationLocationId) {
      issue("destinationLocationId", "Source and destination must differ.");
    }
    if (value.locationId !== null) issue("locationId", "Transfers use source and destination only.");
  } else {
    if (!value.locationId) issue("locationId", "Choose a location.");
    if (value.sourceLocationId !== null || value.destinationLocationId !== null) issue("locationId", "Only transfers use two locations.");
  }
  if (value.kind === "ADJUSTMENT") {
    if (!value.reason) issue("reason", "Enter a reason for the adjustment.");
  } else if (value.reason !== null) issue("reason", "Only adjustments have a reason.");
});
export type MovementInput = z.infer<typeof movementSchema>;
