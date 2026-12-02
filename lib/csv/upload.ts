import { CsvError, MAX_CSV_BYTES } from "./parse.ts";

export async function readCsvUpload(value: FormDataEntryValue | null) {
  if (!(value instanceof File)) throw new CsvError("Choose a CSV file.");
  if (!value.name.toLowerCase().endsWith(".csv")) throw new CsvError("Upload a file with a .csv extension.");
  if (!value.size) throw new CsvError("The CSV file is empty.");
  if (value.size > MAX_CSV_BYTES) {
    throw new CsvError(`CSV files must be ${Math.floor(MAX_CSV_BYTES / 1024)} KB or smaller.`);
  }
  const text = await value.text();
  return { name: value.name, text };
}
