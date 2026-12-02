"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getActiveUser } from "@/app/lib/session";
import { managerAccessError } from "@/lib/authorization";
import { CsvError } from "@/lib/csv/parse";
import { readCsvUpload } from "@/lib/csv/upload";
import { importItems } from "@/lib/items/import";
import { initialItemImportState, type ItemImportState } from "@/lib/items/import-state";

export async function importItemsAction(
  _previous: ItemImportState, formData: FormData,
): Promise<ItemImportState> {
  const actor = await getActiveUser();
  const denied = managerAccessError(actor);
  if (!actor || denied) return { ...initialItemImportState, error: denied?.message ?? "Authentication required." };

  let upload: { name: string; text: string };
  try {
    upload = await readCsvUpload(formData.get("file"));
  } catch (error) {
    if (error instanceof CsvError) return { ...initialItemImportState, error: error.message };
    console.error("[items] Unexpected CSV upload failure");
    return { ...initialItemImportState, error: "Unable to read the CSV file. Try again." };
  }

  try {
    const report = await importItems(prisma, actor.id, upload.text);
    if (report.summary.created) {
      revalidatePath("/manager/items");
      revalidatePath("/stock");
      revalidatePath("/alerts");
      revalidatePath("/", "layout");
    }
    const { created, failed, total } = report.summary;
    return {
      fileName: upload.name,
      results: report.results,
      summary: report.summary,
      error: null,
      message: total
        ? `Processed ${total} rows: ${created} created, ${failed} failed.`
        : "The CSV file has no data rows.",
    };
  } catch (error) {
    if (error instanceof CsvError) {
      return { ...initialItemImportState, fileName: upload.name, error: error.message };
    }
    const code = typeof error === "object" && error !== null && "code" in error
      && typeof error.code === "string" && /^P\d{4}$/.test(error.code) ? error.code : undefined;
    console.error("[items] Unexpected CSV import failure", { code });
    return {
      ...initialItemImportState, fileName: upload.name,
      error: "Unable to import the CSV file. No rows were changed by this failed request.",
    };
  }
}
