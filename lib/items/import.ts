import type { PrismaClient } from "../../generated/prisma/client.ts";
import type { ZodError } from "zod";
import { parseCsv, requireHeaders, rowLengthError, valueAt } from "../csv/parse.ts";
import { itemSchema, type ItemInput } from "../validations/items.ts";
import { changeItem } from "./change-item.ts";
import { ItemError } from "./errors.ts";

export type ItemImportRow = {
  row: number;
  status: "created" | "failed";
  sku: string;
  message: string;
  itemId?: string;
};

export type ItemImportReport = {
  results: ItemImportRow[];
  summary: { total: number; created: number; failed: number };
};

const labels: Record<string, string> = {
  sku: "SKU",
  name: "Name",
  description: "Description",
  unitOfMeasure: "Unit of measure",
  reorderLevel: "Reorder level",
  categoryId: "Category",
};

function validationMessage(error: ZodError) {
  const fields = error.flatten().fieldErrors as Record<string, string[] | undefined>;
  return Object.entries(fields)
    .map(([field, messages]) => `${labels[field] ?? field}: ${messages?.[0] ?? "Invalid value."}`)
    .join("; ");
}

export type ItemImportDeps = {
  create: (input: ItemInput) => Promise<{ id: string }>;
};

export async function importItems(
  prisma: PrismaClient, actorId: string, text: string,
  deps: ItemImportDeps = {
    create: (input) => changeItem(prisma, actorId, { operation: "create", input }),
  },
): Promise<ItemImportReport> {
  const { headers, rows } = parseCsv(text);
  const columns = requireHeaders(headers, [
    "sku", "name", "description", "unit_of_measure", "reorder_level", "category",
  ]);
  const categories = await prisma.category.findMany({ select: { id: true, name: true } });
  const categoriesByName = new Map(categories.map((category) => [category.name.trim().toLowerCase(), category.id]));
  const results: ItemImportRow[] = [];

  for (const record of rows) {
    const sku = valueAt(record, columns, "sku").trim();
    const lengthError = rowLengthError(record, columns);
    if (lengthError) {
      results.push({ row: record.rowNumber, status: "failed", sku, message: lengthError });
      continue;
    }
    if (!record.values.some((value) => value.trim())) {
      results.push({ row: record.rowNumber, status: "failed", sku, message: "Row is empty." });
      continue;
    }
    const categoryName = valueAt(record, columns, "category").trim();
    const categoryId = categoriesByName.get(categoryName.toLowerCase());
    if (!categoryId) {
      results.push({
        row: record.rowNumber, status: "failed", sku,
        message: `Category "${categoryName || "(blank)"}" was not found. Create it first.`,
      });
      continue;
    }
    const parsed = itemSchema.safeParse({
      sku,
      name: valueAt(record, columns, "name"),
      description: valueAt(record, columns, "description"),
      unitOfMeasure: valueAt(record, columns, "unit_of_measure"),
      reorderLevel: valueAt(record, columns, "reorder_level"),
      categoryId,
    });
    if (!parsed.success) {
      results.push({ row: record.rowNumber, status: "failed", sku, message: validationMessage(parsed.error) });
      continue;
    }
    try {
      const saved = await deps.create(parsed.data);
      results.push({
        row: record.rowNumber, status: "created", sku: parsed.data.sku,
        message: "Item created with creation history.", itemId: saved.id,
      });
    } catch (error) {
      if (error instanceof ItemError) {
        results.push({ row: record.rowNumber, status: "failed", sku, message: error.message });
        continue;
      }
      const code = typeof error === "object" && error !== null && "code" in error
        && typeof error.code === "string" && /^P\d{4}$/.test(error.code) ? error.code : undefined;
      console.error("[items] CSV row import failed", { code });
      results.push({ row: record.rowNumber, status: "failed", sku, message: "Unable to import this row. Try again." });
    }
  }

  return {
    results,
    summary: {
      total: results.length,
      created: results.filter((result) => result.status === "created").length,
      failed: results.filter((result) => result.status === "failed").length,
    },
  };
}
