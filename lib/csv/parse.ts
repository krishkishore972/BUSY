export const MAX_CSV_BYTES = 512 * 1024;
export const MAX_CSV_ROWS = 1_000;

export class CsvError extends Error {
  readonly rowNumber: number | null;
  constructor(message: string, rowNumber: number | null = null) {
    super(message);
    this.rowNumber = rowNumber;
  }
}

export type CsvRecord = { rowNumber: number; values: string[] };

// RFC 4180-style parsing with quoted commas, escaped quotes and newlines.
// A malformed quote is a structural file error; row-level value errors are
// reported by the importers without stopping later rows.
export function parseCsv(input: string, options: { maxRows?: number } = {}) {
  const text = input.replace(/^\uFEFF/, "");
  if (!text.trim()) throw new CsvError("The CSV file is empty.");
  if (text.includes("\u0000")) throw new CsvError("The CSV file contains binary data.");
  const maxRows = options.maxRows ?? MAX_CSV_ROWS;
  const records: CsvRecord[] = [];
  let field = "";
  let values: string[] = [];
  let inQuotes = false;
  let closedQuote = false;
  let rowNumber = 1;
  let index = 0;

  const pushRecord = () => {
    values.push(field);
    records.push({ rowNumber, values });
    rowNumber++;
    values = [];
    field = "";
    closedQuote = false;
  };

  while (index < text.length) {
    const character = text[index];
    if (inQuotes) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 2;
          continue;
        }
        inQuotes = false;
        closedQuote = true;
        index++;
        continue;
      }
      field += character;
      index++;
      continue;
    }
    if (closedQuote && character !== "," && character !== "\r" && character !== "\n") {
      throw new CsvError(`Unexpected character after a closing quote in row ${rowNumber}.`, rowNumber);
    }
    if (character === '"') {
      if (field.length) throw new CsvError(`Unexpected quote in row ${rowNumber}.`, rowNumber);
      inQuotes = true;
      index++;
      continue;
    }
    if (character === ",") {
      values.push(field);
      field = "";
      closedQuote = false;
      index++;
      continue;
    }
    if (character === "\r" || character === "\n") {
      if (character === "\r" && text[index + 1] === "\n") index++;
      pushRecord();
      index++;
      continue;
    }
    field += character;
    index++;
  }
  if (inQuotes) throw new CsvError(`Unclosed quoted field in row ${rowNumber}.`, rowNumber);
  if (field.length || values.length || closedQuote) pushRecord();

  const [header, ...rows] = records;
  if (!header) throw new CsvError("The CSV file has no header row.");
  if (rows.length > maxRows) throw new CsvError(`Use at most ${maxRows} data rows.`);
  return { headers: header.values, rows };
}

export function requireHeaders(
  headers: string[], required: readonly string[], optional: readonly string[] = [],
) {
  const normalized = headers.map((header) => header.trim().toLowerCase());
  if (normalized.some((header) => !header)) throw new CsvError("Every CSV column needs a header.");
  const duplicate = normalized.find((header, index) => normalized.indexOf(header) !== index);
  if (duplicate) throw new CsvError(`Duplicate CSV column: ${duplicate}.`);
  const allowed = new Set([...required, ...optional]);
  const unknown = normalized.find((header) => !allowed.has(header));
  if (unknown) throw new CsvError(`Unknown CSV column: ${unknown}.`);
  const missing = required.filter((header) => !normalized.includes(header));
  if (missing.length) throw new CsvError(`Missing CSV column(s): ${missing.join(", ")}.`);
  return Object.fromEntries(normalized.map((header, index) => [header, index])) as Record<string, number>;
}

export function hasColumn(columns: Record<string, number>, name: string) {
  return Object.hasOwn(columns, name);
}

export function valueAt(record: CsvRecord, columns: Record<string, number>, name: string) {
  const index = columns[name];
  return index === undefined ? "" : record.values[index] ?? "";
}

export function rowLengthError(record: CsvRecord, columns: Record<string, number>) {
  const expected = Object.keys(columns).length;
  return record.values.length === expected ? null
    : `Row ${record.rowNumber} has ${record.values.length} columns; expected ${expected}.`;
}
