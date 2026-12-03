import Papa from "papaparse";
import readExcelFile from "read-excel-file/node";

export interface RawSheet {
  name: string;
  rows: string[][];
}

export type SpreadsheetErrorCode = "unsupported_type" | "unreadable_file" | "empty_file" | "too_large";

export class SpreadsheetError extends Error {
  constructor(
    readonly code: SpreadsheetErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "SpreadsheetError";
  }
}

export const MAX_ROWS = 20_000;
const MAX_COLUMNS = 200;
const MAX_UNCOMPRESSED_BYTES = 150 * 1024 * 1024;
const CENTRAL_DIRECTORY_SIGNATURE = 0x02014b50;
const END_OF_CENTRAL_DIRECTORY_SIGNATURE = 0x06054b50;

export async function readSpreadsheet(fileName: string, content: Buffer): Promise<RawSheet[]> {
  const extension = fileName.toLowerCase().split(".").pop();
  if (content.length === 0) throw new SpreadsheetError("empty_file", "This file is empty.");

  let sheets: RawSheet[];
  if (extension === "xlsx") sheets = await readXlsx(content);
  else if (extension === "csv" || extension === "tsv" || extension === "txt") sheets = [readCsv(content)];
  else if (extension === "xls") {
    throw new SpreadsheetError(
      "unsupported_type",
      "Old .xls files are not supported. Save the file as .xlsx and try again.",
    );
  } else throw new SpreadsheetError("unsupported_type", "Please upload an .xlsx or .csv file.");

  const trimmedSheets = sheets.map(trimSheet);
  if (trimmedSheets.every((sheet) => sheet.rows.length === 0)) {
    throw new SpreadsheetError("empty_file", "No data was found in this file.");
  }
  const rowCount = trimmedSheets.reduce((total, sheet) => total + sheet.rows.length, 0);
  const columnCount = trimmedSheets.reduce((widest, sheet) => Math.max(widest, sheet.rows[0]?.length ?? 0), 0);
  if (rowCount > MAX_ROWS || columnCount > MAX_COLUMNS) {
    throw new SpreadsheetError(
      "too_large",
      `The limit is ${MAX_ROWS} rows and ${MAX_COLUMNS} columns. Split the file and try again.`,
    );
  }
  return trimmedSheets;
}

async function readXlsx(content: Buffer): Promise<RawSheet[]> {
  if (content.length < 22 || content.readUInt16BE(0) !== 0x504b) {
    throw new SpreadsheetError(
      "unreadable_file",
      "This is not a real .xlsx file. It may be renamed, damaged or password protected.",
    );
  }
  if (declaredUncompressedBytes(content) > MAX_UNCOMPRESSED_BYTES) {
    throw new SpreadsheetError("too_large", "This workbook is too large once unpacked.");
  }
  try {
    const sheets = await readExcelFile(content);
    return sheets.map(({ sheet, data }) => ({ name: sheet, rows: data.map((row) => row.map(cellToText)) }));
  } catch {
    throw new SpreadsheetError(
      "unreadable_file",
      "This workbook could not be read. It may be damaged or password protected.",
    );
  }
}

/** Stops files that are small on disk but expand to gigabytes. */
function declaredUncompressedBytes(content: Buffer): number {
  const searchStart = Math.max(0, content.length - 65_557);
  for (let offset = content.length - 22; offset >= searchStart; offset--) {
    if (content.readUInt32LE(offset) !== END_OF_CENTRAL_DIRECTORY_SIGNATURE) continue;
    let entryOffset = content.readUInt32LE(offset + 16);
    let totalBytes = 0;
    while (entryOffset + 46 <= content.length && content.readUInt32LE(entryOffset) === CENTRAL_DIRECTORY_SIGNATURE) {
      totalBytes += content.readUInt32LE(entryOffset + 24);
      entryOffset +=
        46 +
        content.readUInt16LE(entryOffset + 28) +
        content.readUInt16LE(entryOffset + 30) +
        content.readUInt16LE(entryOffset + 32);
    }
    return totalBytes;
  }
  throw new SpreadsheetError("unreadable_file", "This workbook is damaged.");
}

function cellToText(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  return String(cell)
    .replace(/\u0000/g, "")
    .trim();
}

function readCsv(content: Buffer): RawSheet {
  const text = decodeText(content);
  if (text.includes("\u0000"))
    throw new SpreadsheetError("unreadable_file", "This does not look like a text CSV file.");
  const parsed = Papa.parse<string[]>(text, { delimitersToGuess: [",", ";", "\t", "|"], skipEmptyLines: false });
  return { name: "CSV", rows: parsed.data.map((row) => row.map((cell) => cell.trim())) };
}

function decodeText(content: Buffer): string {
  if (content[0] === 0xff && content[1] === 0xfe) return new TextDecoder("utf-16le").decode(content);
  if (content[0] === 0xfe && content[1] === 0xff) return new TextDecoder("utf-16be").decode(content);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(content);
  } catch {
    return new TextDecoder("windows-1252").decode(content);
  }
}

/** Drops blank rows at the end and makes every row equally wide. Leading rows stay so row numbers match Excel. */
function trimSheet(sheet: RawSheet): RawSheet {
  let lastRow = sheet.rows.length;
  while (lastRow > 0 && sheet.rows[lastRow - 1]?.every((cell) => cell === "")) lastRow--;
  const rows = sheet.rows.slice(0, lastRow);
  const usedWidth = rows.reduce((widest, row) => {
    let width = row.length;
    while (width > 0 && row[width - 1] === "") width--;
    return Math.max(widest, width);
  }, 0);
  return {
    name: sheet.name,
    rows: rows.map((row) => Array.from({ length: usedWidth }, (_, index) => row[index] ?? "")),
  };
}
