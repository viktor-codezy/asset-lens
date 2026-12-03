import type { AssetType, DriveType, StorageDrive } from "@asset-lens/contracts";
import { cleanText, parseNumber } from "./text";

export interface TextSpan {
  start: number;
  end: number;
}
export interface FoundValue<Value> extends TextSpan {
  value: Value;
}

const BRANDS: readonly [name: string, pattern: RegExp][] = [
  ["HPE", /\b(?:hpe|hewlett[ -]packard enterprise)\b/i],
  ["HP", /\b(?:hp|hewlett[ -]packard)\b/i],
  ["Dell", /\bdell(?: emc| inc\.?)?\b/i],
  ["Lenovo", /\blenovo\b/i],
  ["Apple", /\bapple\b/i],
  ["Microsoft", /\b(?:microsoft|msft)\b/i],
  ["ASUS", /\basus\b/i],
  ["Acer", /\bacer\b/i],
  ["Intel", /\bintel\b/i],
  ["Samsung", /\bsamsung\b/i],
  ["LG", /\blg\b/i],
  ["MSI", /\bmsi\b/i],
  ["Toshiba", /\b(?:toshiba|dynabook)\b/i],
  ["Fujitsu", /\bfujitsu\b/i],
  ["Panasonic", /\bpanasonic\b/i],
  ["Huawei", /\bhuawei\b/i],
  ["Razer", /\brazer\b/i],
  ["Framework", /\bframework\b/i],
  ["Gigabyte", /\bgigabyte\b/i],
  ["Supermicro", /\bsuper ?micro\b/i],
  ["Cisco", /\bcisco\b/i],
  ["IBM", /\bibm\b/i],
  ["Synology", /\bsynology\b/i],
  ["QNAP", /\bqnap\b/i],
  ["Logitech", /\blogitech\b/i],
  ["BenQ", /\bbenq\b/i],
  ["AOC", /\baoc\b/i],
  ["ViewSonic", /\bviewsonic\b/i],
  ["Philips", /\bphilips\b/i],
  ["Canon", /\bcanon\b/i],
  ["Epson", /\bepson\b/i],
  ["Brother", /\bbrother\b/i],
  ["Ubiquiti", /\b(?:ubiquiti|unifi)\b/i],
  ["Netgear", /\bnetgear\b/i],
  ["Google", /\bgoogle\b/i],
];

interface ProductLine {
  pattern: RegExp;
  manufacturer: string;
  assetType: AssetType;
}

const PRODUCT_LINES: readonly ProductLine[] = [
  { pattern: /\b(?:latitude|lat(?= ?\d{4})|xps|inspiron|vostro)\b/i, manufacturer: "Dell", assetType: "laptop" },
  {
    pattern: /\bprecision\b.*\btower\b|\bprecision ?(?:t\d|3[46]\d0|5[68]\d0|7[689]\d0)/i,
    manufacturer: "Dell",
    assetType: "workstation",
  },
  { pattern: /\bprecision\b/i, manufacturer: "Dell", assetType: "workstation" },
  { pattern: /\boptiplex\b/i, manufacturer: "Dell", assetType: "desktop" },
  { pattern: /\bpoweredge\b/i, manufacturer: "Dell", assetType: "server" },
  {
    pattern: /\b(?:elitebook|probook|zbook|pavilion|spectre|envy|omnibook)\b/i,
    manufacturer: "HP",
    assetType: "laptop",
  },
  { pattern: /\b(?:prodesk|elitedesk)\b/i, manufacturer: "HP", assetType: "desktop" },
  { pattern: /\bz[1-8] ?(?:g\d|tower|sff)\b/i, manufacturer: "HP", assetType: "workstation" },
  { pattern: /\bproliant\b/i, manufacturer: "HPE", assetType: "server" },
  { pattern: /\b(?:thinkpad|ideapad|thinkbook|yoga)\b/i, manufacturer: "Lenovo", assetType: "laptop" },
  { pattern: /\bthinkcentre\b/i, manufacturer: "Lenovo", assetType: "desktop" },
  { pattern: /\bthinkstation\b/i, manufacturer: "Lenovo", assetType: "workstation" },
  { pattern: /\bthinksystem\b/i, manufacturer: "Lenovo", assetType: "server" },
  { pattern: /\bthinkvision\b/i, manufacturer: "Lenovo", assetType: "monitor" },
  { pattern: /\bmac ?book\b/i, manufacturer: "Apple", assetType: "laptop" },
  { pattern: /\bimac\b/i, manufacturer: "Apple", assetType: "all_in_one" },
  { pattern: /\bmac ?mini\b/i, manufacturer: "Apple", assetType: "mini_pc" },
  { pattern: /\bmac (?:studio|pro)\b/i, manufacturer: "Apple", assetType: "workstation" },
  { pattern: /\bipad\b/i, manufacturer: "Apple", assetType: "tablet" },
  { pattern: /\biphone\b/i, manufacturer: "Apple", assetType: "phone" },
  { pattern: /\bsurface (?:laptop|book|pro)\b/i, manufacturer: "Microsoft", assetType: "laptop" },
  { pattern: /\bsurface go\b/i, manufacturer: "Microsoft", assetType: "tablet" },
  { pattern: /\bsurface studio\b/i, manufacturer: "Microsoft", assetType: "all_in_one" },
  { pattern: /\b(?:expertbook|zenbook|vivobook)\b/i, manufacturer: "ASUS", assetType: "laptop" },
  { pattern: /\b(?:travelmate|aspire|swift)\b/i, manufacturer: "Acer", assetType: "laptop" },
  { pattern: /\bveriton\b/i, manufacturer: "Acer", assetType: "desktop" },
  { pattern: /\bnuc\b/i, manufacturer: "Intel", assetType: "mini_pc" },
  { pattern: /\b(?:lifebook)\b/i, manufacturer: "Fujitsu", assetType: "laptop" },
  { pattern: /\bprimergy\b/i, manufacturer: "Fujitsu", assetType: "server" },
  { pattern: /\btoughbook\b/i, manufacturer: "Panasonic", assetType: "laptop" },
  { pattern: /\bultrasharp\b/i, manufacturer: "Dell", assetType: "monitor" },
  { pattern: /\bcatalyst\b/i, manufacturer: "Cisco", assetType: "network" },
  { pattern: /\braspberry pi\b/i, manufacturer: "Raspberry Pi", assetType: "mini_pc" },
  { pattern: /\blaserjet\b/i, manufacturer: "HP", assetType: "printer" },
];

/** JavaScript's \b does not treat Vietnamese letters as letters, so "máy chủ" would never end at one. */
function wholeWords(words: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${words})(?![\\p{L}\\p{N}_])`, "iu");
}

/** Accessories come first: "laptop dock" is a dock, not a laptop. */
const TYPE_WORDS: readonly [AssetType, RegExp][] = [
  [
    "peripheral",
    wholeWords(
      "keyboards?|mouse|mice|docks?|docking(?: station)?s?|headsets?|webcams?|chargers?|adapters?|cables?|speakers?|usb hub|laptop (?:bag|stand)s?|ups|bàn phím|chuột|tai nghe",
    ),
  ],
  ["monitor", wholeWords("monitors?|màn hình")],
  ["printer", wholeWords("printers?|scanners?|máy in")],
  ["network", wholeWords("switch(?:es)?|routers?|firewalls?|access points?")],
  ["phone", wholeWords("phones?|smartphones?|điện thoại")],
  ["nas", wholeWords("nas|storage (?:server|array)|san")],
  ["all_in_one", wholeWords("all[- ]in[- ]ones?|aio")],
  ["workstation", wholeWords("workstations?|máy trạm")],
  ["server", wholeWords("servers?|máy chủ")],
  ["laptop", wholeWords("laptops?|notebooks?|ultrabooks?|chromebooks?|2[- ]in[- ]1|máy tính xách tay|xách tay")],
  ["mini_pc", wholeWords("mini[- ]?pcs?|thin clients?")],
  ["tablet", wholeWords("tablets?")],
  ["desktop", wholeWords("desktops?(?: pcs?)?|pcs?|máy tính để bàn|máy bàn|computers?")],
];

function findSpan(text: string, pattern: RegExp): TextSpan | null {
  const match = pattern.exec(text);
  return match ? { start: match.index, end: match.index + match[0].length } : null;
}

export function findTypeWord(text: string): FoundValue<AssetType> | null {
  for (const [assetType, pattern] of TYPE_WORDS) {
    const span = findSpan(text, pattern);
    if (span) return { value: assetType, ...span };
  }
  return null;
}

export function findBrand(text: string): FoundValue<string> | null {
  for (const [brand, pattern] of BRANDS) {
    const span = findSpan(text, pattern);
    if (!span) continue;
    // "Intel Core i5" and "Intel Xeon" describe the processor, not the maker of the machine.
    if (
      brand === "Intel" &&
      /^\s*(?:\(r\))?\s*(?:core|xeon|i[3579]|celeron|pentium|n\d{2,3}\b)/i.test(text.slice(span.end))
    )
      continue;
    if (brand === "Apple" && /^\s*m[1-9]\b/i.test(text.slice(span.end))) continue;
    return { value: brand, ...span };
  }
  return null;
}

export function findProductLine(text: string): ProductLine | null {
  return PRODUCT_LINES.find((line) => line.pattern.test(text)) ?? null;
}

const CPU_CORE = [
  String.raw`core\s*ultra\s*[3579]?\s*\d{0,3}[a-z]{0,2}`,
  String.raw`(?:core\s*)?i[3579](?:[-\s]?\d{4,5}[a-z]{0,3}\d?)?(?:\s*\(?\d{1,2}(?:th|st|nd|rd)\s*gen\)?)?`,
  String.raw`xeon(?:\s*(?:platinum|gold|silver|bronze))?(?:\s*(?:[ewd]\d?)?[-\s]?\d{4,5}[a-z]{0,2}(?:\s*v\d)?)?`,
  String.raw`ryzen(?:\s*(?:threadripper|ai))?(?:\s*(?:pro\s*)?[3579])?(?:\s*pro)?(?:\s*[a-z]?\d{4}[a-z]{0,2})?`,
  String.raw`epyc(?:\s*\d{4}[a-z]?)?`,
  String.raw`(?:celeron|pentium|athlon)(?:\s*(?:gold|silver))?(?:\s*[a-z]?\d{4}[a-z]?)?`,
  String.raw`snapdragon(?:\s*x(?:\s*(?:elite|plus))?)?`,
  String.raw`m[1-5](?:\s*(?:pro|max|ultra))?(?!\s*(?:nvme|ssd|2280))`,
].join("|");
const CPU_PATTERN = new RegExp(
  String.raw`(?:\b(\d)\s*x\s*)?\b(?:(?:intel|amd|apple|qualcomm)(?:\s*\(r\))?\s*)?(?:${CPU_CORE})(?![\w])`,
  "i",
);

export function findCpu(text: string): FoundValue<string> | null {
  const span = findSpan(text, CPU_PATTERN);
  if (!span) return null;
  return { ...span, value: normalizeCpu(text.slice(span.start, span.end)) };
}

export function normalizeCpu(text: string): string {
  const value = text
    .replace(/\((?:r|tm)\)/gi, "")
    .replace(/\s+@.*$/, "")
    .replace(/\s+(?:cpu|processor)$/i, "")
    .replace(/^(\d)\s*x\s*/i, "$1x ")
    .replace(/\s+/g, " ")
    .trim();
  return value
    .replace(/\bI([3579])\b/g, "i$1")
    .replace(/\b(i[3579])\s+(\d{4,5})/g, "$1-$2")
    .replace(
      /\b(xeon|core|ryzen|intel|apple|celeron|pentium)\b/gi,
      (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    )
    .replace(/\bm([1-5])\b/g, "M$1");
}

const GRAPHICS_PATTERN =
  /\b(?:nvidia|geforce|rtx|gtx|quadro|radeon)\b[\w\s-]*?(?:\d{3,4}(?:\s*(?:ti|super|xt|ada))?)(?:\s*\d{1,2}\s*gb)?\b/i;
const OS_PATTERN =
  /\b(?:windows|win) ?(?:server ?\d{4}|\d{1,2}(?:\.\d)?)(?: ?(?:pro|home|enterprise))?\b|\b(?:ubuntu|macos|rhel|debian)(?: ?\d+(?:\.\d+)?)?\b/i;

export function findGraphics(text: string): FoundValue<string> | null {
  const span = findSpan(text, GRAPHICS_PATTERN);
  return span ? { ...span, value: text.slice(span.start, span.end).trim() } : null;
}

export function findOperatingSystem(text: string): FoundValue<string> | null {
  const span = findSpan(text, OS_PATTERN);
  return span ? { ...span, value: text.slice(span.start, span.end) } : null;
}

const SCREEN_PATTERN =
  /(?<![\w.])(\d{1,2}(?:[.,]\d{1,2})?)\s*-?\s*(?:"|''|”|″|inch(?:es)?\b|in\b(?!\s+(?:use|stock|storage))|inches\b)/i;
const CENTIMETRE_PATTERN = /(?<![\w.])(\d{2}(?:[.,]\d{1,2})?)\s*cm\b/i;

function isPlausibleScreen(inches: number): boolean {
  return inches >= 7 && inches <= 65;
}

export function findScreenSize(text: string): FoundValue<number> | null {
  const inchMatch = SCREEN_PATTERN.exec(text);
  const centimetreMatch = inchMatch ? null : CENTIMETRE_PATTERN.exec(text);
  const match = inchMatch ?? centimetreMatch;
  if (!match?.[1]) return null;
  const size = parseNumber(match[1]);
  const inches = centimetreMatch ? Math.round((size / 2.54) * 10) / 10 : size;
  return isPlausibleScreen(inches) ? { value: inches, start: match.index, end: match.index + match[0].length } : null;
}

/** For a dedicated screen column, where a bare "14" is enough. */
export function parseScreenSize(text: string): number | null {
  const found = findScreenSize(text);
  if (found) return found.value;
  const bareNumber = /^(\d{1,2}(?:[.,]\d{1,2})?)(?:\D.*)?$/.exec(text.trim());
  if (!bareNumber?.[1]) return null;
  const inches = parseNumber(bareNumber[1]);
  return isPlausibleScreen(inches) ? inches : null;
}

export interface Capacity extends TextSpan {
  quantity: number;
  capacityGb: number;
  isTerabytes: boolean;
  hint: "ram" | "storage" | null;
  driveType: DriveType;
}

const CAPACITY_PATTERN =
  /(?<![\w.])(?:(\d{1,2})\s*[x×*]\s*)?(\d+(?:[.,]\d+)*)\s*(tb|gb|mb|gigabytes?|gigs?|terabytes?|g|t|go|mo|to(?=\s*(?:ssd|hdd|nvme|sas|$)))\b(?!\s*\/\s*s)/gi;
const RAM_HINT = /^[\s\-:(]*(?:of\s+)?(?:lp)?(?:ddr\d?\w*|ram|memory|mem|unified|ecc)\b/i;
const STORAGE_HINT =
  /^[\s\-:(]*(?:m\.?2\s+)?(?:(?:pcie|sata|sas|nvme)\s+)*(?:ssd|hdd|nvme|sas|sata|emmc|disk|drive|hard|storage|rom)\w*/i;
const RAM_PREFIX = /(?:\bram|\bmemory|\bmem|\bddr\d\w*)[\s:=-]*$/i;
const STORAGE_PREFIX = /(?:\bssd|\bhdd|\bnvme|\bdisk|\bstorage|\bdrive)[\s:=-]*$/i;

/** "Go", "Mo" and "To" are French for GB, MB and TB. */
export function findCapacities(text: string): Capacity[] {
  const capacities: Capacity[] = [];
  for (const match of text.matchAll(CAPACITY_PATTERN)) {
    const unit = (match[3] ?? "").toLowerCase();
    const isTerabytes = unit.startsWith("t");
    const multiplier = isTerabytes ? 1000 : unit === "mb" || unit === "mo" ? 1 / 1024 : 1;
    const start = match.index;
    let end = start + match[0].length;
    const textAfter = text.slice(end);
    const textBefore = text.slice(0, start);
    const ramHint = RAM_HINT.exec(textAfter);
    const storageHint = STORAGE_HINT.exec(textAfter);
    let hint: Capacity["hint"] = null;
    if (ramHint) hint = "ram";
    else if (storageHint) hint = "storage";
    else if (RAM_PREFIX.test(textBefore)) hint = "ram";
    else if (STORAGE_PREFIX.test(textBefore)) hint = "storage";
    const hintText = ramHint?.[0] ?? storageHint?.[0] ?? "";
    end += hintText.length;
    capacities.push({
      quantity: match[1] ? Number(match[1]) : 1,
      capacityGb: Math.round(parseNumber(match[2] ?? "0") * multiplier * 100) / 100,
      isTerabytes,
      hint,
      driveType: detectDriveType(storageHint ? hintText : (STORAGE_PREFIX.exec(textBefore)?.[0] ?? "")),
      start,
      end,
    });
  }
  return capacities.filter(
    (capacity) => capacity.capacityGb > 0 && capacity.capacityGb <= MAX_DRIVE_GB && capacity.quantity > 0,
  );
}

function detectDriveType(text: string): DriveType {
  if (/nvme/i.test(text)) return "nvme";
  if (/ssd|m\.?2/i.test(text)) return "ssd";
  if (/emmc/i.test(text)) return "emmc";
  if (/\bsas\b/i.test(text)) return "sas";
  if (/hdd|hard|sata/i.test(text)) return "hdd";
  return "unknown";
}

export type CapacityUnit = "MB" | "GB" | "TB";

export function unitFromHeader(header: string | null): CapacityUnit | null {
  const match = /\b(mb|gb|tb)\b/i.exec(header ?? "");
  return match?.[1] ? (match[1].toUpperCase() as CapacityUnit) : null;
}

function toGigabytes(value: number, unit: CapacityUnit): number {
  if (unit === "MB") return Math.round((value / 1024) * 100) / 100;
  return unit === "TB" ? value * 1000 : value;
}

export interface ParsedCapacity<Value> {
  value: Value;
  /** True when the unit was missing from both the cell and the header. */
  unitWasGuessed: boolean;
}

export function parseRam(text: string, headerUnit: CapacityUnit | null = null): ParsedCapacity<number> | null {
  const capacities = findCapacities(text).filter((capacity) => capacity.hint !== "storage");
  if (capacities.length > 0) {
    const total = capacities.reduce(
      (sum, capacity) => sum + capacity.quantity * capacity.capacityGb * (capacity.isTerabytes ? 1.024 : 1),
      0,
    );
    return boundedRam(Math.round(total * 100) / 100, false);
  }
  const bareNumber = /^\D*?(\d+(?:[.,]\d+)*)(?:\s*(?:ddr\d|ram))?$/i.exec(text.trim());
  if (!bareNumber?.[1]) return null;
  const amount = parseNumber(bareNumber[1]);
  if (!(amount > 0)) return null;
  // Nobody has 16384 GB in a laptop: large bare numbers are megabytes.
  const unit = headerUnit ?? (amount >= 1024 ? "MB" : "GB");
  return boundedRam(toGigabytes(amount, unit), headerUnit === null);
}

/** Numbers outside these limits are typing mistakes or belong to another column. */
const MAX_RAM_GB = 100_000;
const MAX_DRIVE_GB = 1_000_000;

function boundedRam(value: number, unitWasGuessed: boolean): ParsedCapacity<number> | null {
  return value > 0 && value <= MAX_RAM_GB ? { value, unitWasGuessed } : null;
}

export function parseStorage(
  text: string,
  headerUnit: CapacityUnit | null = null,
): ParsedCapacity<StorageDrive[]> | null {
  const raidLevel = /\braid[\s-]*(\d{1,2})\b/i.exec(text)?.[1] ?? null;
  const raid = raidLevel ? `RAID ${raidLevel}` : null;
  const capacities = findCapacities(text).filter((capacity) => capacity.hint !== "ram");
  if (capacities.length > 0) {
    const sharedType = capacities.length === 1 ? detectDriveType(text) : "unknown";
    return { value: capacities.map((capacity) => toDrive(capacity, raid, sharedType)), unitWasGuessed: false };
  }
  const bareNumber = /^(?:(\d{1,2})\s*[x×]\s*)?(\d+(?:[.,]\d+)?)(\s*(?:ssd|hdd|nvme).*)?$/i.exec(text.trim());
  if (!bareNumber?.[2]) return null;
  const amount = parseNumber(bareNumber[2]);
  if (!(amount > 0)) return null;
  const unit = headerUnit ?? (amount <= 16 ? "TB" : "GB");
  const drive: StorageDrive = {
    driveQuantity: bareNumber[1] ? Number(bareNumber[1]) : 1,
    capacityGb: toGigabytes(amount, unit),
    driveType: detectDriveType(text),
    raidLevel: raid,
  };
  return drive.driveQuantity > 0 && drive.capacityGb > 0 && drive.capacityGb <= MAX_DRIVE_GB
    ? { value: [drive], unitWasGuessed: headerUnit === null }
    : null;
}

export function toDrive(capacity: Capacity, raidLevel: string | null, fallbackType: DriveType): StorageDrive {
  return {
    driveQuantity: capacity.quantity,
    capacityGb: capacity.capacityGb,
    driveType: capacity.driveType === "unknown" ? fallbackType : capacity.driveType,
    raidLevel,
  };
}

export function parseSerial(text: string): string | null {
  const cleaned = cleanText(text).replace(/^(?:s\/?n|serial(?: (?:no|number))?)[.:#\s]+/i, "");
  return cleaned === "" ? null : cleaned;
}

export const LABELLED_SERIAL_PATTERN =
  /\b(?:s\/n|sn|serial(?: (?:no\.?|number))?|service tag)[:#\s]+([a-z0-9][a-z0-9-]{4,})/i;

export function looksLikeSerial(text: string): boolean {
  return /^(?=.*\d)(?=.*[a-z])[a-z0-9-]{6,20}$/i.test(text) && !findCpu(text) && findCapacities(text).length === 0;
}
