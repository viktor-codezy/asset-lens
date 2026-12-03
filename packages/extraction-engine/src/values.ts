import type { AssetType, DriveType, StorageDrive } from "@asset-lens/contracts";
import { cleanText, parseNumber } from "./text";
import type { Capacity, CapacityUnit, FoundValue, ParsedCapacity, ProductLine, TextSpan } from "./value.interfaces";
import {
  BRANDS,
  CAPACITY_PATTERN,
  CENTIMETRE_PATTERN,
  CPU_PATTERN,
  GRAPHICS_PATTERN,
  MAX_DRIVE_GB,
  MAX_RAM_GB,
  OS_PATTERN,
  PRODUCT_LINES,
  RAM_HINT,
  RAM_PREFIX,
  SCREEN_PATTERN,
  STORAGE_HINT,
  STORAGE_PREFIX,
  TYPE_WORDS,
} from "./value.constants";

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

export function findGraphics(text: string): FoundValue<string> | null {
  const span = findSpan(text, GRAPHICS_PATTERN);
  return span ? { ...span, value: text.slice(span.start, span.end).trim() } : null;
}

export function findOperatingSystem(text: string): FoundValue<string> | null {
  const span = findSpan(text, OS_PATTERN);
  return span ? { ...span, value: text.slice(span.start, span.end) } : null;
}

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

export function unitFromHeader(header: string | null): CapacityUnit | null {
  const match = /\b(mb|gb|tb)\b/i.exec(header ?? "");
  return match?.[1] ? (match[1].toUpperCase() as CapacityUnit) : null;
}

function toGigabytes(value: number, unit: CapacityUnit): number {
  if (unit === "MB") return Math.round((value / 1024) * 100) / 100;
  return unit === "TB" ? value * 1000 : value;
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

export function looksLikeSerial(text: string): boolean {
  return /^(?=.*\d)(?=.*[a-z])[a-z0-9-]{6,20}$/i.test(text) && !findCpu(text) && findCapacities(text).length === 0;
}
