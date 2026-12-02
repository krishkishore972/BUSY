import type { ReceiptImportRow } from "./import-receipts.ts";

export type ReceiptImportState = {
  fileName: string | null;
  results: ReceiptImportRow[];
  summary: { total: number; recorded: number; replayed: number; failed: number } | null;
  error: string | null;
  message: string | null;
};

export const initialReceiptImportState: ReceiptImportState = {
  fileName: null, results: [], summary: null, error: null, message: null,
};
