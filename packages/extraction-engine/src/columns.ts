import type { ColumnMapping, TargetField } from "@asset-lens/contracts";
import { cleanText, levenshteinDistance } from "./text";
import { parseDescription } from "./description";
import {
  findBrand,
  findCapacities,
  findCpu,
  findProductLine,
  findScreenSize,
  findTypeWord,
  looksLikeSerial,
} from "./values";
import type { HeaderMatch, LearnedMappings, ValueScores } from "./column.interfaces";
import {
  COMMON_DRIVE_SIZES,
  COMMON_RAM_SIZES,
  EXACT_ONLY,
  HEADER_CACHE_LIMIT,
  HEADER_SYNONYMS,
  RECOGNISABLE,
  SAMPLE_SIZE,
  SINGLE_USE,
} from "./column.constants";

export function normalizeHeader(header: string): string {
  return header
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const headerMatchCache = new Map<string, HeaderMatch | null>();

export function matchHeader(header: string): HeaderMatch | null {
  const cached = headerMatchCache.get(header);
  if (cached !== undefined) return cached;
  if (headerMatchCache.size >= HEADER_CACHE_LIMIT) headerMatchCache.clear();
  const match = findHeaderMatch(header);
  headerMatchCache.set(header, match);
  return match;
}

function findHeaderMatch(header: string): HeaderMatch | null {
  const normalized = normalizeHeader(header);
  if (normalized === "" || normalized.length > 45) return null;

  for (const [field, synonyms] of entries()) {
    if (synonyms.includes(normalized)) return { targetField: field, score: 1 };
  }

  // "CPU / RAM / Disk" names several fields, so its cells hold several values.
  const parts = header
    .split(/[/|,+&]|\band\b/i)
    .map(normalizeHeader)
    .filter(Boolean);
  const partFields = new Set(parts.map(exactField).filter((field): field is TargetField => field !== null));
  if (partFields.size >= 2) return { targetField: "combined", score: 0.95 };

  let best: HeaderMatch | null = null;
  const hasDigit = /\d/.test(normalized);
  const padded = ` ${normalized} `;
  for (const [field, synonyms] of entries()) {
    for (const synonym of synonyms) {
      let score = 0;
      if (!EXACT_ONLY.has(synonym) && padded.includes(` ${synonym} `)) {
        score = 0.7 + 0.25 * (synonym.length / normalized.length);
      } else if (!hasDigit && synonym.length >= 5 && Math.abs(synonym.length - normalized.length) <= 3) {
        const similarity = 1 - levenshteinDistance(synonym, normalized) / Math.max(synonym.length, normalized.length);
        if (similarity >= 0.75) score = similarity * 0.85;
      }
      if (score > (best?.score ?? 0)) best = { targetField: field, score };
    }
  }
  return best;
}

function entries(): [TargetField, readonly string[]][] {
  return Object.entries(HEADER_SYNONYMS) as [TargetField, readonly string[]][];
}

function exactField(normalized: string): TargetField | null {
  return entries().find(([, synonyms]) => synonyms.includes(normalized))?.[0] ?? null;
}

/** Scores what a column contains, ignoring its name. */
export function scoreValues(columnValues: string[]): ValueScores {
  const values = columnValues.map(cleanText).filter(Boolean).slice(0, SAMPLE_SIZE);
  if (values.length === 0) return {};
  const share = (predicate: (value: string) => boolean) => values.filter(predicate).length / values.length;
  const uniqueShare = new Set(values).size / values.length;
  const isShort = (value: string) => value.split(" ").length <= 4;

  const combinedShare = share((value) => {
    const parsed = parseDescription(value);
    const specCount = [parsed.cpu, parsed.ramGb, parsed.storage.length || null, parsed.screenSizeInches].filter(
      (part) => part !== null,
    ).length;
    const hasIdentity = parsed.manufacturer !== null || findProductLine(value) !== null;
    return (
      specCount >= 2 ||
      (specCount >= 1 && hasIdentity && value.split(" ").length >= 3) ||
      (findBrand(value) !== null && findProductLine(value) !== null)
    );
  });
  const onlyCapacity = (value: string) =>
    findCapacities(value).length > 0 && !findCpu(value) && !findBrand(value) && !findProductLine(value);
  const isStorage = (value: string) =>
    onlyCapacity(value) &&
    findCapacities(value).some((item) => item.hint === "storage" || item.isTerabytes || item.capacityGb >= 120);
  const isRam = (value: string) =>
    onlyCapacity(value) &&
    findCapacities(value).every((item) => item.hint !== "storage" && !item.isTerabytes && item.capacityGb <= 1024);
  const storageShare = share(isStorage);

  return {
    combined: combinedShare,
    cpu: share((value) => findCpu(value) !== null && !findProductLine(value) && findCapacities(value).length === 0),
    ram: share(isRam),
    storage: storageShare,
    screen_size: share((value) => findScreenSize(value) !== null && value.length <= 14),
    serial_number:
      share((value) => looksLikeSerial(value) && !/^[a-z]{2,5}-\d{2,6}$/i.test(value) && !findProductLine(value)) *
      (uniqueShare > 0.7 ? 1 : 0.3),
    asset_tag: share((value) => /^[a-z]{2,6}-?\d{2,6}$/i.test(value)) * (uniqueShare > 0.9 ? 1 : 0.2),
    manufacturer: share((value) => {
      const brand = findBrand(value);
      return brand !== null && brand.end - brand.start >= value.length - 5;
    }),
    asset_type: share(
      (value) => findTypeWord(value) !== null && isShort(value) && !findBrand(value) && !findProductLine(value),
    ),
    model: share((value) => findProductLine(value) !== null && findBrand(value) === null),
    purchase_date: share((value) => /^\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}$/.test(value)),
  };
}

export function mapColumns(
  headers: (string | null)[],
  dataRows: string[][],
  learnedMappings: LearnedMappings,
): ColumnMapping[] {
  const mappings = headers.map((headerText, columnIndex): ColumnMapping => {
    const values = dataRows.slice(0, SAMPLE_SIZE * 3).map((row) => row[columnIndex] ?? "");
    return mapColumn(headerText, columnIndex, values, learnedMappings);
  });
  promoteServiceTag(mappings, dataRows);
  return resolveConflicts(mappings);
}

function mapColumn(
  headerText: string | null,
  columnIndex: number,
  values: string[],
  learnedMappings: LearnedMappings,
): ColumnMapping {
  const build = (
    targetField: TargetField,
    confidence: number,
    source: ColumnMapping["source"] = "heuristic",
  ): ColumnMapping => ({
    columnIndex,
    headerText,
    targetField,
    confidence: Math.round(confidence * 100) / 100,
    source,
  });
  const learned = headerText ? learnedMappings.get(normalizeHeader(headerText)) : undefined;
  if (learned) return build(learned, 0.95, "learned");

  const scores = scoreValues(values);
  const hasValues = values.some((value) => cleanText(value) !== "");
  const headerMatch = headerText ? matchHeader(headerText) : null;
  const bestByValue = RECOGNISABLE.map((field) => ({ field, score: scores[field] ?? 0 })).sort(
    (left, right) => right.score - left.score,
  )[0];

  if (headerMatch) {
    const { targetField, score } = headerMatch;
    if (!hasValues) return build(targetField, score * 0.9);
    // "Tên máy" and "Device name" may mean the network name or the model. Product names settle it.
    if (targetField === "hostname" && Math.max(scores.combined ?? 0, scores.model ?? 0) >= 0.7)
      return build("model", 0.75);
    const agreement = scores[targetField];
    // Free text ("Notes", "Location") has no shape to check, so the header alone decides.
    // A weak match such as "Stuff" for "Staff" gives way to values that are clearly something else.
    if (agreement === undefined && score < 0.7 && bestByValue && bestByValue.score >= 0.8)
      return build(bestByValue.field, 0.7);
    if (agreement === undefined) return build(targetField, score * 0.9);
    // A model column reading "Dell Latitude 5420 i7 16GB" holds combined text even though its header is right.
    const contradicts = bestByValue && bestByValue.score >= 0.7 && agreement < 0.2 && bestByValue.field !== targetField;
    const valueIsSubtype =
      targetField === "combined" &&
      bestByValue &&
      bestByValue.field !== "combined" &&
      bestByValue.score >= 0.8 &&
      agreement < 0.2;
    if (valueIsSubtype) return build(bestByValue.field, 0.75);
    if (contradicts && targetField !== "serial_number" && targetField !== "asset_tag" && targetField !== "asset_type") {
      return build(bestByValue.field, 0.7);
    }
    return build(targetField, Math.min(0.99, score * 0.8 + agreement * 0.19));
  }

  if (bestByValue && bestByValue.score >= 0.5 && hasValues)
    return build(bestByValue.field, Math.min(0.85, bestByValue.score * 0.85));
  const numberField = headerText === null ? guessBareNumbers(values) : null;
  if (numberField) return build(numberField, 0.55);
  return build(hasValues ? "other" : "ignored", 0.5);
}

/** For files without headers or units, where a column is just "16, 8, 32". */
function guessBareNumbers(values: string[]): TargetField | null {
  const numbers = values.map(cleanText).filter(Boolean).map(Number);
  if (numbers.length < 2) return null;
  const smallest = Math.min(...numbers);
  if (smallest >= 120 && numbers.every((value) => COMMON_DRIVE_SIZES.has(value))) return "storage";
  return smallest <= 64 && numbers.every((value) => COMMON_RAM_SIZES.has(value)) ? "ram" : null;
}

/** A column called "Tag" is often the Dell service tag. If nothing else is the serial, it probably is. */
function promoteServiceTag(mappings: ColumnMapping[], dataRows: string[][]): void {
  if (mappings.some((mapping) => mapping.targetField === "serial_number")) return;
  for (const mapping of mappings) {
    if (mapping.targetField !== "asset_tag" || mapping.source !== "heuristic") continue;
    const scores = scoreValues(dataRows.slice(0, SAMPLE_SIZE).map((row) => row[mapping.columnIndex] ?? ""));
    if ((scores.serial_number ?? 0) < 0.7 || (scores.asset_tag ?? 0) >= 0.5) continue;
    mapping.targetField = "serial_number";
    mapping.confidence = 0.65;
    return;
  }
}

/** Two "serial" columns cannot both be right: the weaker one is kept as extra information. */
function resolveConflicts(mappings: ColumnMapping[]): ColumnMapping[] {
  for (const field of SINGLE_USE) {
    const candidates = mappings
      .filter((mapping) => mapping.targetField === field)
      .sort((left, right) => right.confidence - left.confidence);
    for (const loser of candidates.slice(1)) {
      if (loser.source === "learned") continue;
      loser.targetField = "other";
      loser.confidence = 0.5;
    }
  }
  return mappings;
}
