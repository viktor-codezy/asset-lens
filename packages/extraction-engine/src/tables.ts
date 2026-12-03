import type { RawSheet } from "./readSpreadsheet";
import { cleanText } from "./text";
import { matchHeader } from "./columns";
import { findCapacities, findCpu, findScreenSize, looksLikeSerial } from "./values";

export interface LocatedTable {
  name: string;
  firstRowIndex: number;
  isTransposed: boolean;
  headerRowIndex: number | null;
  headers: (string | null)[];
  rawCells: string[][];
}

const CERTAIN_HEADER_SCORE = 0.8;

interface HeaderScore {
  matchedCells: number;
  matchedFields: number;
  filledCells: number;
  looksLikeData: boolean;
}

function scoreHeaderRow(row: string[]): HeaderScore {
  const filled = row.map(cleanText).filter(Boolean);
  const matches = filled.map(matchHeader).filter((match) => match !== null && match.score >= 0.64);
  const dataCells = filled.filter((cell) => {
    const isPlainNumber = /^[\d.,]+$/.test(cell);
    const isSpec =
      findCapacities(cell).length > 0 ||
      findScreenSize(cell) !== null ||
      (findCpu(cell) !== null && matchHeader(cell) === null);
    return isPlainNumber || isSpec || (looksLikeSerial(cell) && matchHeader(cell) === null);
  }).length;
  return {
    matchedCells: matches.length,
    matchedFields: new Set(matches.map((match) => match?.targetField)).size,
    filledCells: filled.length,
    looksLikeData: dataCells > 0 && dataCells >= matches.length,
  };
}

function isHeaderRow(row: string[]): boolean {
  const score = scoreHeaderRow(row);
  if (score.looksLikeData || score.filledCells === 0) return false;
  return score.matchedFields >= 2 && score.matchedCells / score.filledCells >= 0.4;
}

/** Splits a sheet into tables: a sheet may hold several, and a table may be turned sideways. */
export function locateTables(sheet: RawSheet): LocatedTable[] {
  if (sheet.rows.length === 0) return [];
  const headerRows = sheet.rows.flatMap((row, index) => (isHeaderRow(row) ? [index] : []));
  if (headerRows.length === 0) {
    const sidewaysTables = locateSidewaysTables(sheet);
    return sidewaysTables.length > 0 ? sidewaysTables : [locateTableWithoutFullHeader(sheet)];
  }

  // A header that repeats (printed pages) belongs to the same table; a different header starts a new one.
  const starts: number[] = [];
  for (const rowIndex of headerRows) {
    const previous = starts.at(-1);
    const isContinuedHeader = previous !== undefined && rowIndex === previous + 1;
    if (previous === undefined || (!isContinuedHeader && !isSameRow(sheet.rows[previous], sheet.rows[rowIndex])))
      starts.push(rowIndex);
  }

  return starts.map((headerStart, tableIndex) => {
    const firstRowIndex = tableIndex === 0 ? 0 : headerStart;
    const endRowIndex = starts[tableIndex + 1] ?? sheet.rows.length;
    const rawCells = sheet.rows.slice(firstRowIndex, endRowIndex);
    const { headerRowIndex, headers } = mergeHeaderRows(rawCells, headerStart - firstRowIndex);
    return {
      name: starts.length > 1 ? `${sheet.name} (table ${tableIndex + 1})` : sheet.name,
      firstRowIndex,
      isTransposed: false,
      headerRowIndex,
      headers,
      rawCells,
    };
  });
}

function isSameRow(left: string[] | undefined, right: string[] | undefined): boolean {
  const normalize = (row: string[] = []) => row.map((cell) => cleanText(cell).toLowerCase()).join("|");
  return normalize(left) === normalize(right);
}

/** Handles headers spread over two rows, for example "Hardware" above "CPU" and "RAM". */
function mergeHeaderRows(
  rows: string[][],
  headerRowIndex: number,
): { headerRowIndex: number; headers: (string | null)[] } {
  const headerRow = rows[headerRowIndex] ?? [];
  const rowBelow = rows[headerRowIndex + 1] ?? [];
  const continuesBelow = isHeaderRow(rowBelow) && !isSameRow(headerRow, rowBelow);
  const lowerRow = continuesBelow ? rowBelow : headerRow;
  const upperRow = continuesBelow ? headerRow : (rows[headerRowIndex - 1] ?? []);
  const upperIsHeader = continuesBelow || upperRow.filter((cell) => matchHeader(cell)).length > 0;
  const headers = lowerRow.map((cell, columnIndex) => {
    const text = cleanText(cell);
    if (text !== "") return text;
    const textAbove = cleanText(upperRow[columnIndex]);
    const matchAbove = textAbove ? matchHeader(textAbove) : null;
    return upperIsHeader && matchAbove && matchAbove.score >= CERTAIN_HEADER_SCORE ? textAbove : null;
  });
  return { headerRowIndex: continuesBelow ? headerRowIndex + 1 : headerRowIndex, headers };
}

function locateSidewaysTables(sheet: RawSheet): LocatedTable[] {
  const firstColumn = sheet.rows.map((row) => row[0] ?? "");
  const columnScore = scoreHeaderRow(firstColumn);
  const width = sheet.rows[0]?.length ?? 0;
  if (width < 2 || columnScore.matchedFields < 3 || columnScore.looksLikeData) return [];
  const blockStarts = findRepeatedBlocks(firstColumn);
  return blockStarts.map((blockStart, blockIndex) => {
    const firstRowIndex = blockIndex === 0 ? 0 : blockStart;
    const rows = sheet.rows.slice(firstRowIndex, blockStarts[blockIndex + 1]);
    const name = blockStarts.length > 1 ? `${sheet.name} (table ${blockIndex + 1})` : sheet.name;
    return turnSideways(name, firstRowIndex, rows, width);
  });
}

/** "Device, Serial, CPU, Device, Serial, CPU" lists one device after another. Each repeat starts a new block. */
function findRepeatedBlocks(labels: string[]): number[] {
  const firstIndex = labels.findIndex((label) => matchHeader(label) !== null);
  const firstLabel = cleanText(labels[firstIndex]).toLowerCase();
  const repeats = labels.flatMap((label, index) => (cleanText(label).toLowerCase() === firstLabel ? [index] : []));
  return repeats.length > 1 ? repeats : [0];
}

function turnSideways(name: string, firstRowIndex: number, rows: string[][], width: number): LocatedTable {
  const usefulRows = rows.filter((row) => row.slice(1).some((cell) => cleanText(cell) !== ""));
  const rawCells = Array.from({ length: width }, (_, columnIndex) => usefulRows.map((row) => row[columnIndex] ?? ""));
  const headers = (rawCells[0] ?? []).map((cell) => cleanText(cell) || null);
  return { name, firstRowIndex, isTransposed: true, headerRowIndex: 0, headers, rawCells };
}

/** Either there is no header at all, or only a lone one such as "Assets" above a single column. */
function locateTableWithoutFullHeader(sheet: RawSheet): LocatedTable {
  const width = sheet.rows[0]?.length ?? 0;
  const headerIndex = sheet.rows.findIndex((row) => {
    const score = scoreHeaderRow(row);
    const requiredCells = Math.min(width, 2);
    return (
      score.matchedCells >= 1 &&
      !score.looksLikeData &&
      score.filledCells >= requiredCells &&
      row.every(
        (cell) => cell === "" || (matchHeader(cell)?.score ?? 0) >= CERTAIN_HEADER_SCORE || score.filledCells > 1,
      )
    );
  });
  const hasHeader = headerIndex >= 0 && headerIndex < 15;
  const headers = hasHeader
    ? (sheet.rows[headerIndex] ?? []).map((cell) => cleanText(cell) || null)
    : Array.from({ length: width }, () => null);
  return {
    name: sheet.name,
    firstRowIndex: 0,
    isTransposed: false,
    headerRowIndex: hasHeader ? headerIndex : null,
    headers,
    rawCells: sheet.rows,
  };
}
