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

export type LearnedMappings = ReadonlyMap<string, TargetField>;

const HEADER_SYNONYMS: Partial<Record<TargetField, readonly string[]>> = {
  asset_type: [
    "type",
    "device type",
    "asset type",
    "equipment type",
    "category",
    "device category",
    "class",
    "asset class",
    "form factor",
    "kind",
    "loại",
    "loại thiết bị",
    "loại máy",
    "typ",
    "type appareil",
  ],
  manufacturer: [
    "manufacturer",
    "make",
    "brand",
    "vendor",
    "mfr",
    "mfg",
    "maker",
    "oem",
    "hãng",
    "hãng sản xuất",
    "thương hiệu",
    "hersteller",
    "fabricant",
  ],
  model: [
    "model",
    "model name",
    "model no",
    "model number",
    "product",
    "product name",
    "device model",
    "mẫu",
    "mẫu máy",
    "dòng máy",
    "modell",
    "modele",
    "modèle",
  ],
  serial_number: [
    "serial",
    "serial number",
    "serial no",
    "sn",
    "s n",
    "service tag",
    "serial num",
    "ser no",
    "serialnumber",
    "số seri",
    "số serial",
    "seriennummer",
    "numero de serie",
    "numéro de série",
    "n de série",
  ],
  cpu: [
    "cpu",
    "processor",
    "proc",
    "chip",
    "chipset",
    "processor type",
    "bộ xử lý",
    "vi xử lý",
    "prozessor",
    "processeur",
  ],
  ram: [
    "ram",
    "memory",
    "mem",
    "ram gb",
    "ram mb",
    "memory gb",
    "memory mb",
    "ram size",
    "installed ram",
    "r a m",
    "bộ nhớ",
    "arbeitsspeicher",
    "memoire",
    "mémoire",
  ],
  storage: [
    "storage",
    "hdd",
    "ssd",
    "disk",
    "hard drive",
    "hard disk",
    "hdd ssd",
    "ssd hdd",
    "drive",
    "drives",
    "storage gb",
    "disk size",
    "capacity",
    "ổ cứng",
    "dung lượng",
    "festplatte",
    "stockage",
  ],
  screen_size: [
    "screen",
    "screen size",
    "display",
    "display size",
    "monitor size",
    "lcd",
    "inches",
    "size in",
    "màn hình",
    "kích thước màn hình",
    "bildschirm",
    "ecran",
  ],
  asset_tag: [
    "asset tag",
    "asset id",
    "asset no",
    "asset number",
    "tag",
    "tag no",
    "barcode",
    "inventory no",
    "inventory number",
    "mã tài sản",
    "id",
  ],
  assigned_to: [
    "assigned to",
    "user",
    "owner",
    "assigned user",
    "employee",
    "used by",
    "custodian",
    "staff",
    "holder",
    "who",
    "who has it",
    "người dùng",
    "người sử dụng",
    "benutzer",
    "utilisateur",
  ],
  location: [
    "location",
    "site",
    "office",
    "room",
    "building",
    "city",
    "branch",
    "where",
    "vị trí",
    "địa điểm",
    "chi nhánh",
    "standort",
  ],
  department: [
    "department",
    "dept",
    "cost centre",
    "cost center",
    "team",
    "business unit",
    "phòng ban",
    "bộ phận",
    "abteilung",
  ],
  purchase_date: [
    "purchase date",
    "purchased",
    "date purchased",
    "bought",
    "acquired",
    "date of purchase",
    "ngày mua",
    "kaufdatum",
  ],
  warranty: ["warranty", "warranty end", "warranty expiry", "bảo hành"],
  operating_system: ["os", "operating system", "hệ điều hành"],
  graphics: ["gpu", "graphics", "graphics card", "video card"],
  hostname: ["hostname", "host name", "computer name", "device name", "pc name", "machine name", "tên máy"],
  status: ["status", "state", "condition", "tình trạng", "trạng thái"],
  notes: ["notes", "note", "comments", "comment", "remarks", "ghi chú"],
  quantity: ["qty", "quantity", "count", "số lượng"],
  combined: [
    "description",
    "item description",
    "item",
    "equipment",
    "specs",
    "spec",
    "specification",
    "specifications",
    "details",
    "configuration",
    "config",
    "hardware",
    "device",
    "asset",
    "asset description",
    "device description",
    "computer",
    "mô tả",
    "cấu hình",
    "thiết bị",
    "beschreibung",
  ],
};

/** Short words that must not match inside longer headers: "ID" is not "Asset ID of owner". */
const EXACT_ONLY = new Set([
  "id",
  "type",
  "tag",
  "item",
  "asset",
  "device",
  "computer",
  "state",
  "class",
  "count",
  "who",
  "where",
  "chip",
  "kind",
  "user",
  "room",
  "product",
  "sn",
  "os",
  "drive",
  "size in",
  "capacity",
  "team",
  "typ",
]);

export function normalizeHeader(header: string): string {
  return header
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export interface HeaderMatch {
  targetField: TargetField;
  score: number;
}

const headerMatchCache = new Map<string, HeaderMatch | null>();
const HEADER_CACHE_LIMIT = 5_000;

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

type ValueScores = Partial<Record<TargetField, number>>;
const SAMPLE_SIZE = 60;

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

/** Fields whose values are easy to recognise. Ties go to the first: "256GB" fits both storage and RAM.
 * Only these may overrule a header. */
const RECOGNISABLE: readonly TargetField[] = [
  "cpu",
  "storage",
  "ram",
  "screen_size",
  "combined",
  "manufacturer",
  "asset_type",
  "serial_number",
  "model",
  "asset_tag",
  "purchase_date",
];
const SINGLE_USE: readonly TargetField[] = [
  "serial_number",
  "asset_type",
  "manufacturer",
  "model",
  "cpu",
  "ram",
  "screen_size",
];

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

const COMMON_RAM_SIZES = new Set([4, 8, 12, 16, 18, 24, 32, 36, 48, 64, 96, 128, 192, 256, 384, 512, 768, 1024]);
const COMMON_DRIVE_SIZES = new Set([
  120, 128, 240, 250, 256, 480, 500, 512, 960, 1000, 1024, 1920, 2000, 2048, 4000, 4096,
]);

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
