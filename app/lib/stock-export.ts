import "server-only";
import { prisma } from "./prisma";
import { requireActiveUser } from "./session";
import { buildStockCsv, readStockExport } from "@/lib/stock/export";

export async function getStockExportCsv() {
  await requireActiveUser();
  const rows = await prisma.$transaction((tx) => readStockExport(tx), {
    isolationLevel: "RepeatableRead",
    maxWait: 10_000,
    timeout: 30_000,
  });
  return buildStockCsv(rows);
}
