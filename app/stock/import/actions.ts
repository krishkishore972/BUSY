"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getActiveUser } from "@/app/lib/session";
import { CsvError } from "@/lib/csv/parse";
import { readCsvUpload } from "@/lib/csv/upload";
import { importReceipts } from "@/lib/stock/import-receipts";
import { initialReceiptImportState, type ReceiptImportState } from "@/lib/stock/import-state";

const importIdSchema = z.uuid();

export async function importReceiptsAction(
  _previous: ReceiptImportState, formData: FormData,
): Promise<ReceiptImportState> {
  const actor = await getActiveUser();
  if (!actor?.isActive) {
    return { ...initialReceiptImportState, error: "Authentication required. Please sign in again." };
  }
  const importId = importIdSchema.safeParse(formData.get("importId"));
  if (!importId.success) {
    return { ...initialReceiptImportState, error: "Reload the page before importing receipts." };
  }

  let upload: { name: string; text: string };
  try {
    upload = await readCsvUpload(formData.get("file"));
  } catch (error) {
    if (error instanceof CsvError) return { ...initialReceiptImportState, error: error.message };
    console.error("[stock] Unexpected CSV upload failure");
    return { ...initialReceiptImportState, error: "Unable to read the CSV file. Try again." };
  }

  try {
    const report = await importReceipts(prisma, actor.id, upload.text, importId.data);
    if (report.summary.recorded) {
      revalidatePath("/stock");
      revalidatePath("/alerts");
      revalidatePath("/", "layout");
      for (const itemId of new Set(report.results.flatMap((result) => result.itemId ? [result.itemId] : []))) {
        revalidatePath(`/stock/${itemId}`);
      }
    }
    const { recorded, replayed, failed, total } = report.summary;
    return {
      fileName: upload.name,
      results: report.results,
      summary: report.summary,
      error: null,
      message: total
        ? `Processed ${total} rows: ${recorded} recorded, ${replayed} already recorded, ${failed} failed.`
        : "The CSV file has no data rows.",
    };
  } catch (error) {
    if (error instanceof CsvError) {
      return { ...initialReceiptImportState, fileName: upload.name, error: error.message };
    }
    const code = typeof error === "object" && error !== null && "code" in error
      && typeof error.code === "string" && /^P\d{4}$/.test(error.code) ? error.code : undefined;
    console.error("[stock] Unexpected CSV receipt import failure", { code });
    return {
      ...initialReceiptImportState, fileName: upload.name,
      error: "Unable to import the CSV file. Check the results and retry with the same page.",
    };
  }
}
