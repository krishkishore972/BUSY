import type { ItemImportRow } from "./import.ts";

export type ItemImportState = {
  fileName: string | null;
  results: ItemImportRow[];
  summary: { total: number; created: number; failed: number } | null;
  error: string | null;
  message: string | null;
};

export const initialItemImportState: ItemImportState = {
  fileName: null, results: [], summary: null, error: null, message: null,
};
