import {
  isComputerType,
  type AssetType,
  type ColumnMapping,
  type CoreField,
  type ExtractedAsset,
  type ExtractedTable,
  type SkippedRow,
  type TargetField,
} from "@asset-lens/contracts";
import { mapColumns, type LearnedMappings } from "./columns";
import { parseDescription, removeLeadingBrand } from "./description";
import type { RawSheet } from "./readSpreadsheet";
import { locateTables, type LocatedTable } from "./tables";
import { cleanText } from "./text";
import {
  findBrand,
  findProductLine,
  findTypeWord,
  normalizeCpu,
  parseRam,
  parseScreenSize,
  parseSerial,
  parseStorage,
  unitFromHeader,
} from "./values";

export function extractSheets(sheets: RawSheet[], learnedMappings: LearnedMappings = new Map()): ExtractedTable[] {
  return sheets.flatMap(locateTables).map((table, position) => {
    const firstDataRow = (table.headerRowIndex ?? -1) + 1;
    const columnMappings = mapColumns(table.headers, table.rawCells.slice(firstDataRow), learnedMappings);
    return buildTable(table, position, columnMappings);
  });
}

/** Runs extraction again on stored cells after the user changed the column mapping. */
export function reextractTable(table: Omit<ExtractedTable, "assets" | "skippedRows">): ExtractedTable {
  return buildTable(
    { ...table, headers: table.columnMappings.map((mapping) => mapping.headerText) },
    table.position,
    table.columnMappings,
  );
}

function buildTable(table: LocatedTable, position: number, columnMappings: ColumnMapping[]): ExtractedTable {
  const { headers, ...location } = table;
  const firstDataRow = (table.headerRowIndex ?? -1) + 1;
  const assets: ExtractedAsset[] = [];
  const skippedRows: SkippedRow[] = [];
  let sectionType: AssetType | null = findTypeWord(table.name)?.value ?? null;

  table.rawCells.forEach((row, rowIndex) => {
    const filledCells = row.map(cleanText).filter(Boolean);
    if (filledCells.length === 0 || rowIndex < firstDataRow) return;
    const skip = (reason: string) =>
      skippedRows.push({ rowIndex, reason, text: filledCells.join(" | ").slice(0, 200) });

    if (isTotalRow(filledCells)) return skip("Total or summary row");
    if (headers.some(Boolean) && isRepeatedHeader(row, headers)) return skip("Repeated header");
    const loneCell = filledCells.length === 1 && row.length > 1 ? filledCells[0] : undefined;
    const loneType = loneCell !== undefined && loneCell.length <= 30 ? findTypeWord(loneCell) : null;
    if (loneCell !== undefined && loneType && !findBrand(loneCell) && !findProductLine(loneCell)) {
      sectionType = loneType.value;
      return skip("Section heading");
    }
    const asset = extractRow(row, rowIndex, columnMappings, sectionType);
    if (!asset) return skip("No asset information found");
    assets.push(asset);
  });
  return { ...location, position, columnMappings, assets, skippedRows };
}

function isTotalRow(filledCells: string[]): boolean {
  return (
    filledCells.length <= 3 && filledCells.some((cell) => /^(?:grand |sub)?-?\s?total\b|^tổng\b|^sum\b/i.test(cell))
  );
}

function isRepeatedHeader(row: string[], headers: (string | null)[]): boolean {
  const filled = row
    .map((cell, index) => ({ cell: cleanText(cell), header: headers[index] }))
    .filter(({ cell }) => cell !== "");
  const sameCells = filled.filter(({ cell, header }) => cell.toLowerCase() === header?.toLowerCase());
  return sameCells.length >= 2 && sameCells.length / filled.length >= 0.6;
}

interface Candidate {
  value: unknown;
  confidence: number;
  reason: string;
  sourceColumnIndex: number | null;
  sourceText: string | null;
}

/** Collects every possible value for each field and keeps the most trusted one. */
class CandidateSet {
  private readonly candidates = new Map<CoreField, Candidate>();

  add(
    field: CoreField,
    value: unknown,
    confidence: number,
    reason: string,
    sourceColumnIndex: number | null,
    sourceText: string | null,
  ): void {
    if (value === null || value === "" || (Array.isArray(value) && value.length === 0)) return;
    const current = this.candidates.get(field);
    if (current && current.confidence >= confidence) return;
    this.candidates.set(field, {
      value,
      confidence: Math.round(confidence * 100) / 100,
      reason,
      sourceColumnIndex,
      sourceText,
    });
  }

  get<Value>(field: CoreField): Value | null {
    return (this.candidates.get(field)?.value as Value | undefined) ?? null;
  }

  confidenceOf(field: CoreField): number {
    return this.candidates.get(field)?.confidence ?? 0;
  }

  get size(): number {
    return this.candidates.size;
  }

  toEvidence(): ExtractedAsset["evidence"] {
    return [...this.candidates].map(([fieldName, { confidence, reason, sourceColumnIndex, sourceText }]) => ({
      fieldName,
      confidence,
      reason,
      sourceColumnIndex,
      sourceText,
    }));
  }
}

function extractRow(
  row: string[],
  rowIndex: number,
  mappings: ColumnMapping[],
  sectionType: AssetType | null,
): ExtractedAsset | null {
  const candidates = new CandidateSet();
  const extraFields: Record<string, string> = {};
  const storageTexts: { text: string; mapping: ColumnMapping }[] = [];

  for (const mapping of mappings) {
    const text = cleanText(row[mapping.columnIndex]);
    if (text === "" || mapping.targetField === "ignored") continue;
    if (mapping.targetField === "storage") storageTexts.push({ text, mapping });
    else readCell(text, mapping, candidates, extraFields);
  }
  readStorage(storageTexts, mappings.filter((mapping) => mapping.targetField === "storage").length, candidates);
  // Title lines and stray comments have no core value and only a cell or two.
  const filledCount = row.filter((cell) => cleanText(cell) !== "").length;
  if (candidates.size === 0) return null;
  if (
    filledCount === 1 &&
    row.length > 2 &&
    candidates.size === 1 &&
    candidates.confidenceOf("serial_number") === 0 &&
    candidates.confidenceOf("model") < 0.6
  )
    return null;

  inferMissingValues(candidates, extraFields, sectionType);
  const assetType = candidates.get<AssetType>("asset_type") ?? "unknown";
  return {
    sourceRowIndex: rowIndex,
    assetType,
    isComputer: isComputerType(assetType),
    manufacturer: candidates.get("manufacturer"),
    model: candidates.get("model"),
    serialNumber: candidates.get("serial_number"),
    cpu: candidates.get("cpu"),
    ramGb: candidates.get("ram"),
    screenSizeInches: candidates.get("screen_size"),
    storage: candidates.get<ExtractedAsset["storage"]>("storage") ?? [],
    extraFields,
    evidence: candidates.toEvidence(),
  };
}

function readCell(
  text: string,
  mapping: ColumnMapping,
  candidates: CandidateSet,
  extraFields: Record<string, string>,
): void {
  const { targetField, columnIndex, headerText } = mapping;
  const columnName = headerText ?? `Column ${columnIndex + 1}`;
  const trust = mapping.source === "user" ? 0.99 : mapping.confidence;
  const add = (field: CoreField, value: unknown, confidence: number, reason: string) =>
    candidates.add(field, value, confidence, reason, columnIndex, text);

  switch (targetField) {
    case "asset_type": {
      const found = findTypeWord(text)?.value ?? findProductLine(text)?.assetType;
      add(
        "asset_type",
        found ?? "other",
        found ? trust : 0.4,
        found ? `Read from "${columnName}"` : `Unfamiliar type in "${columnName}"`,
      );
      if (!found) addExtra(extraFields, "original_type", text);
      return;
    }
    case "manufacturer": {
      const brand = findBrand(text);
      add("manufacturer", brand?.value ?? text, trust, `Read from "${columnName}"`);
      return;
    }
    case "serial_number": {
      const serialNumber = parseSerial(text);
      const isDamaged = /^\d(?:\.\d+)?e\+?\d+$/i.test(text);
      add(
        "serial_number",
        serialNumber,
        isDamaged ? 0.2 : trust,
        isDamaged ? "Excel turned this serial into a rounded number" : `Read from "${columnName}"`,
      );
      return;
    }
    case "cpu":
      add("cpu", normalizeCpu(text), trust, `Read from "${columnName}"`);
      return;
    case "ram": {
      const ram = parseRam(text, unitFromHeader(headerText));
      if (ram)
        add(
          "ram",
          ram.value,
          ram.unitWasGuessed ? Math.min(trust, 0.65) : trust,
          ram.unitWasGuessed ? `"${columnName}" has no unit, so it was guessed` : `Read from "${columnName}"`,
        );
      else addExtra(extraFields, columnName, text);
      return;
    }
    case "screen_size": {
      const screenSize = parseScreenSize(text);
      if (screenSize !== null) add("screen_size", screenSize, trust, `Read from "${columnName}"`);
      else addExtra(extraFields, columnName, text);
      return;
    }
    case "model":
      readDescription(text, trust, columnName, add, extraFields, true);
      return;
    case "combined":
      readDescription(text, trust * 0.9, columnName, add, extraFields, false);
      return;
    case "other":
      addExtra(extraFields, columnName, text);
      return;
    default:
      addExtra(extraFields, targetField, text);
  }
}

function readDescription(
  text: string,
  trust: number,
  columnName: string,
  add: (field: CoreField, value: unknown, confidence: number, reason: string) => void,
  extraFields: Record<string, string>,
  isModelColumn: boolean,
): void {
  const parsed = parseDescription(text);
  const reason = `Split out of "${columnName}"`;
  const specCount = [parsed.cpu, parsed.ramGb, parsed.storage[0]].filter(
    (part) => part !== null && part !== undefined,
  ).length;
  // "MacBook Air M2" is a model name, not a model followed by a processor.
  const isPlainModel = isModelColumn && specCount < 2 && parsed.ramGb === null && parsed.storage.length === 0;
  // Without a known maker or product line, the leftover text may not be a model at all.
  const hasIdentity = parsed.manufacturer !== null || findProductLine(text) !== null;
  add(
    "model",
    isPlainModel ? removeLeadingBrand(text) : parsed.model,
    isPlainModel ? trust : hasIdentity ? trust * 0.9 : 0.5,
    isPlainModel ? `Read from "${columnName}"` : reason,
  );
  add(
    "manufacturer",
    parsed.manufacturer,
    trust * 0.9,
    parsed.manufacturer ? `Recognised from "${columnName}"` : reason,
  );
  add(
    "asset_type",
    parsed.assetType,
    findTypeWord(text) ? trust * 0.85 : trust * 0.8,
    findTypeWord(text) ? reason : "Inferred from the product line",
  );
  add("serial_number", parsed.serialNumber, trust * 0.9, reason);
  add("cpu", parsed.cpu, isPlainModel ? trust * 0.6 : trust * 0.9, reason);
  add(
    "ram",
    parsed.ramGb,
    parsed.ramIsGuess ? 0.55 : trust * 0.9,
    parsed.ramIsGuess ? `${reason}; could also be storage` : reason,
  );
  add("storage", parsed.storage, trust * 0.9, reason);
  add("screen_size", parsed.screenSizeInches, trust * 0.9, reason);
  if (parsed.graphics) addExtra(extraFields, "graphics", parsed.graphics);
  if (parsed.operatingSystem) addExtra(extraFields, "operating_system", parsed.operatingSystem);
}

/** Separate "SSD" and "HDD" columns describe one machine, so their drives are joined. */
function readStorage(
  storageTexts: { text: string; mapping: ColumnMapping }[],
  storageColumnCount: number,
  candidates: CandidateSet,
): void {
  const parsed = storageTexts.flatMap(({ text, mapping }) => {
    const storage = parseStorage(text, unitFromHeader(mapping.headerText));
    if (!storage) return [];
    const headerMatch = /\b(ssd|hdd)\b/i.exec(mapping.headerText ?? "");
    const headerNamesBoth = /ssd/i.test(mapping.headerText ?? "") && /hdd/i.test(mapping.headerText ?? "");
    // Alone, "HDD" often just means "disk". Beside an "SSD" column it really means a hard drive.
    const headerIsSpecific = !headerNamesBoth && (/ssd/i.test(mapping.headerText ?? "") || storageColumnCount > 1);
    const headerType = headerMatch?.[1] && headerIsSpecific ? (headerMatch[1].toLowerCase() as "ssd" | "hdd") : null;
    const drives = storage.value.map((drive) =>
      headerType && drive.driveType === "unknown" ? { ...drive, driveType: headerType } : drive,
    );
    return [{ drives, mapping, text, unitWasGuessed: storage.unitWasGuessed }];
  });
  const first = parsed[0];
  if (!first) return;
  const trust = first.mapping.source === "user" ? 0.99 : first.mapping.confidence;
  const unitWasGuessed = parsed.some((part) => part.unitWasGuessed);
  candidates.add(
    "storage",
    parsed.flatMap((part) => part.drives),
    unitWasGuessed ? Math.min(trust, 0.65) : trust,
    unitWasGuessed
      ? "No unit given, so it was guessed"
      : `Read from "${parsed.map((part) => part.mapping.headerText ?? `Column ${part.mapping.columnIndex + 1}`).join('" and "')}"`,
    first.mapping.columnIndex,
    parsed.map((part) => part.text).join(" | "),
  );
}

function inferMissingValues(
  candidates: CandidateSet,
  extraFields: Record<string, string>,
  sectionType: AssetType | null,
): void {
  const model = candidates.get<string>("model");
  const productLine = model ? findProductLine(model) : null;
  if (productLine) {
    if (!candidates.get("manufacturer"))
      candidates.add("manufacturer", productLine.manufacturer, 0.8, "Inferred from the product line", null, model);
    if (!candidates.get("asset_type"))
      candidates.add("asset_type", productLine.assetType, 0.75, "Inferred from the product line", null, model);
  }
  if (!candidates.get("asset_type") && sectionType)
    candidates.add("asset_type", sectionType, 0.65, "Taken from the section or sheet name", null, null);
  const notes = extraFields["notes"];
  const noteType = notes ? findTypeWord(notes) : null;
  if (!candidates.get("asset_type") && noteType)
    candidates.add("asset_type", noteType.value, 0.5, "Guessed from the notes", null, notes ?? null);
  if (!candidates.get("asset_type") && /xeon|epyc/i.test(candidates.get<string>("cpu") ?? "")) {
    candidates.add(
      "asset_type",
      "server",
      0.45,
      "Guessed from the server-class processor",
      null,
      candidates.get("cpu"),
    );
  }
}

function addExtra(extraFields: Record<string, string>, key: TargetField | string, text: string): void {
  const existing = extraFields[key];
  extraFields[key] = existing && existing !== text ? `${existing}; ${text}` : text;
}
