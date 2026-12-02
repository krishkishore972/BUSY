import { createHash } from "node:crypto";
import type { PrismaClient } from "../../generated/prisma/client.ts";
import type { ZodError } from "zod";
import { parseCsv, requireHeaders, rowLengthError, valueAt } from "../csv/parse.ts";
import { movementSchema, type MovementInput } from "../validations/stock.ts";
import { recordMovement } from "./record-movement.ts";
import { StockError } from "./errors.ts";

export type ReceiptImportRow = {
  row: number;
  status: "recorded" | "replayed" | "failed";
  sku: string;
  location: string;
  quantity: string;
  message: string;
  itemId?: string;
  movementId?: string;
};

export type ReceiptImportReport = {
  results: ReceiptImportRow[];
  summary: { total: number; recorded: number; replayed: number; failed: number };
};

const labels: Record<string, string> = {
  requestId: "Request ID",
  itemId: "Item",
  quantity: "Quantity",
  locationId: "Location",
};

function validationMessage(error: ZodError) {
  const fields = error.flatten().fieldErrors as Record<string, string[] | undefined>;
  return Object.entries(fields)
    .map(([field, messages]) => `${labels[field] ?? field}: ${messages?.[0] ?? "Invalid value."}`)
    .join("; ");
}

// Deterministic per-form-row IDs make a repeated submission of the same form
// replay through the movement service instead of adding duplicate receipts.
export function deterministicRequestId(importId: string, row: number, payload: string) {
  const hex = createHash("sha256").update(`${importId}\n${row}\n${payload}`).digest("hex");
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export type ReceiptImportDeps = {
  record: (input: MovementInput) => Promise<{ id: string; itemId: string; replayed: boolean }>;
};

export async function importReceipts(
  prisma: PrismaClient, actorId: string, text: string, importId: string,
  deps: ReceiptImportDeps = { record: (input) => recordMovement(prisma, actorId, input) },
): Promise<ReceiptImportReport> {
  const { headers, rows } = parseCsv(text);
  const columns = requireHeaders(
    headers, ["sku", "location", "quantity"], ["location_id", "request_id"],
  );
  const items = await prisma.item.findMany({ select: { id: true, sku: true, archivedAt: true } });
  const locations = await prisma.location.findMany({ select: { id: true, name: true } });
  const itemsBySku = new Map(items.map((item) => [item.sku.trim().toLowerCase(), item]));
  const locationsById = new Map(locations.map((location) => [location.id, location]));
  const locationsByName = new Map<string, { id: string; name: string }[]>();
  for (const location of locations) {
    const key = location.name.trim().toLowerCase();
    locationsByName.set(key, [...(locationsByName.get(key) ?? []), location]);
  }
  const results: ReceiptImportRow[] = [];

  for (const record of rows) {
    const sku = valueAt(record, columns, "sku").trim();
    const locationName = valueAt(record, columns, "location").trim();
    const quantity = valueAt(record, columns, "quantity").trim();
    const fail = (message: string) => results.push({
      row: record.rowNumber, status: "failed", sku, location: locationName, quantity, message,
    });
    const lengthError = rowLengthError(record, columns);
    if (lengthError) {
      fail(lengthError);
      continue;
    }
    if (!record.values.some((value) => value.trim())) {
      fail("Row is empty.");
      continue;
    }
    const item = itemsBySku.get(sku.toLowerCase());
    if (!item) {
      fail(`Item SKU "${sku || "(blank)"}" was not found.`);
      continue;
    }
    const locationIdValue = valueAt(record, columns, "location_id").trim();
    let location = locationIdValue ? locationsById.get(locationIdValue) : undefined;
    if (locationIdValue && !location) {
      fail("Location ID was not found.");
      continue;
    }
    if (location && locationName && location.name.trim().toLowerCase() !== locationName.toLowerCase()) {
      fail("Location name does not match location_id.");
      continue;
    }
    if (!location) {
      const matches = locationsByName.get(locationName.toLowerCase()) ?? [];
      if (!matches.length) {
        fail(`Location "${locationName || "(blank)"}" was not found.`);
        continue;
      }
      if (matches.length > 1) {
        fail("Multiple locations have this name. Provide a location_id column.");
        continue;
      }
      location = matches[0];
    }
    const requestIdValue = valueAt(record, columns, "request_id").trim();
    const requestId = requestIdValue || deterministicRequestId(
      importId, record.rowNumber, `${sku.toLowerCase()}:${location.id}:${quantity}`,
    );
    const parsed = movementSchema.safeParse({
      requestId, itemId: item.id, kind: "RECEIPT", quantity,
      locationId: location.id, sourceLocationId: null, destinationLocationId: null, reason: null,
    });
    if (!parsed.success) {
      fail(validationMessage(parsed.error));
      continue;
    }
    try {
      const saved = await deps.record(parsed.data);
      results.push({
        row: record.rowNumber, status: saved.replayed ? "replayed" : "recorded",
        sku: item.sku, location: location.name, quantity: parsed.data.quantity,
        message: saved.replayed ? "Already recorded; no duplicate was added." : "Receipt recorded.",
        itemId: saved.itemId, movementId: saved.id,
      });
    } catch (error) {
      if (error instanceof StockError) {
        fail(error.message);
        continue;
      }
      const code = typeof error === "object" && error !== null && "code" in error
        && typeof error.code === "string" && /^P\d{4}$/.test(error.code) ? error.code : undefined;
      console.error("[stock] CSV receipt import failed", { code });
      fail("Unable to import this row. Try again.");
    }
  }

  return {
    results,
    summary: {
      total: results.length,
      recorded: results.filter((result) => result.status === "recorded").length,
      replayed: results.filter((result) => result.status === "replayed").length,
      failed: results.filter((result) => result.status === "failed").length,
    },
  };
}
