import type { AssetType, StorageDrive } from "@asset-lens/contracts";
import { cleanText } from "./text";
import {
  findBrand,
  findCapacities,
  findCpu,
  findGraphics,
  findOperatingSystem,
  findProductLine,
  findScreenSize,
  findTypeWord,
  LABELLED_SERIAL_PATTERN,
  toDrive,
  type Capacity,
  type TextSpan,
} from "./values";

export interface ParsedDescription {
  assetType: AssetType | null;
  manufacturer: string | null;
  model: string | null;
  serialNumber: string | null;
  cpu: string | null;
  ramGb: number | null;
  ramIsGuess: boolean;
  storage: StorageDrive[];
  screenSizeInches: number | null;
  graphics: string | null;
  operatingSystem: string | null;
}

/** Reads every value it can out of text such as "HP EliteBook 840 G8 / i5 / 16GB / 256GB SSD / 14in". */
export function parseDescription(rawText: string): ParsedDescription {
  const originalText = cleanText(rawText);
  let text = originalText;
  const spans: TextSpan[] = [];

  // Blanking keeps every position unchanged, so later matches still line up with the original text.
  const consume = (span: TextSpan) => {
    spans.push(span);
    text = text.slice(0, span.start) + " ".repeat(span.end - span.start) + text.slice(span.end);
  };

  const serialMatch = LABELLED_SERIAL_PATTERN.exec(text);
  if (serialMatch) consume({ start: serialMatch.index, end: serialMatch.index + serialMatch[0].length });
  const graphics = findGraphics(text);
  if (graphics) consume(graphics);
  const operatingSystem = findOperatingSystem(text);
  if (operatingSystem) consume(operatingSystem);
  const screen = findScreenSize(text);
  if (screen) consume(screen);
  const cpu = findCpu(text);
  if (cpu) consume(cpu);

  let capacities = findCapacities(text);
  const shorthand =
    capacities.length === 0 ? /\b(4|8|12|16|24|32|48|64)\s*\/\s*(128|256|500|512|1000|1024)\b/.exec(text) : null;
  if (shorthand) {
    const span = { start: shorthand.index, end: shorthand.index + shorthand[0].length };
    const base = { quantity: 1, isTerabytes: false, driveType: "unknown" as const, ...span };
    capacities = [
      { ...base, capacityGb: Number(shorthand[1]), hint: "ram" },
      { ...base, capacityGb: Number(shorthand[2]), hint: "storage" },
    ];
  }
  // "512 ssd" without a unit is always gigabytes.
  const bareDrive = /\b(\d{3,4})\s*(ssd|nvme|hdd)\b/i.exec(text);
  if (bareDrive && !capacities.some((capacity) => capacity.hint === "storage")) {
    capacities.push({
      quantity: 1,
      capacityGb: Number(bareDrive[1]),
      isTerabytes: false,
      hint: "storage",
      driveType: bareDrive[2]?.toLowerCase() as "ssd" | "nvme" | "hdd",
      start: bareDrive.index,
      end: bareDrive.index + bareDrive[0].length,
    });
  }
  capacities.forEach(consume);
  const { ram, ramIsGuess, drives } = splitCapacities(capacities);
  const raidLevel = /\braid[\s-]*(\d{1,2})\b/i.exec(originalText)?.[1];

  const brand = findBrand(text);
  const typeWord = findTypeWord(text);
  const firstSpecStart = spans.length > 0 ? Math.min(...spans.map((span) => span.start)) : originalText.length;
  const textBeforeSpecs = originalText.slice(0, firstSpecStart);
  const hasModelBeforeSpecs = /[a-z]{2,}/i.test(textBeforeSpecs);
  const modelSource = hasModelBeforeSpecs ? textBeforeSpecs : text;
  const productLine = findProductLine(modelSource);

  return {
    assetType: typeWord?.value ?? productLine?.assetType ?? null,
    manufacturer: brand?.value ?? productLine?.manufacturer ?? null,
    model: cleanModel(modelSource, brand !== null || productLine !== null || typeWord !== null || spans.length > 0),
    serialNumber: serialMatch?.[1] ?? null,
    cpu: cpu?.value ?? null,
    ramGb: ram ? Math.round(ram.quantity * ram.capacityGb * 100) / 100 : null,
    ramIsGuess,
    storage: drives.map((drive) => toDrive(drive, raidLevel ? `RAID ${raidLevel}` : null, "unknown")),
    screenSizeInches: screen?.value ?? null,
    graphics: graphics?.value ?? null,
    operatingSystem: operatingSystem?.value ?? null,
  };
}

function splitCapacities(capacities: Capacity[]): { ram: Capacity | null; ramIsGuess: boolean; drives: Capacity[] } {
  const drives = capacities.filter(
    (capacity) => capacity.hint === "storage" || (capacity.hint === null && capacity.isTerabytes),
  );
  const labelledRam = capacities.find((capacity) => capacity.hint === "ram") ?? null;
  const unlabelled = capacities.filter((capacity) => capacity.hint === null && !capacity.isTerabytes);
  if (labelledRam) return { ram: labelledRam, ramIsGuess: false, drives: [...drives, ...unlabelled].sort(byPosition) };

  const [smallest, ...rest] = [...unlabelled].sort((left, right) => left.capacityGb - right.capacityGb);
  if (!smallest) return { ram: null, ramIsGuess: false, drives };
  // A single unlabelled size could be either. Small ones are RAM; large ones are RAM only beside a known drive.
  const isRam = rest.length > 0 || drives.length > 0 || smallest.capacityGb <= 64;
  if (!isRam) return { ram: null, ramIsGuess: false, drives: [smallest] };
  return {
    ram: smallest,
    ramIsGuess: rest.length === 0 && drives.length === 0,
    drives: [...drives, ...rest].sort(byPosition),
  };
}

function byPosition(left: Capacity, right: Capacity): number {
  return left.start - right.start;
}

const TRAILING_TYPE_WORDS =
  /[\s,-]+(?:laptop|notebook|desktop(?: pc)?|workstation|server|monitor|keyboard|mouse|nas|tablet|printer|pc|computer)s?$/i;

/** Removes the brand, device words and leftover separators from a model name. */
export function cleanModel(text: string, hasOtherSignals = true): string | null {
  let model = cleanText(text)
    .replace(/\s*[,/|;()[\]]+(?:\s*[,/|;()[\]\s-]+)*/g, " ")
    .replace(/\s+-\s+/g, " ")
    .trim();
  model = removeLeadingBrand(model)
    .replace(/\blat(?=\s?\d{4})/i, "Latitude")
    .replace(/^[\s\-–:.]+|[\s\-–:.]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  model = model.replace(TRAILING_TYPE_WORDS, "").trim();
  if (findTypeWord(model)?.end === model.length && findTypeWord(model)?.start === 0) return null;
  if (!/[a-z0-9]{2}/i.test(model) || !hasOtherSignals) return null;
  return model;
}

export function removeLeadingBrand(text: string): string {
  const brand = findBrand(text);
  if (!brand || brand.start > 2) return text;
  const withoutBrand = text.slice(brand.end).trim();
  return /\w/.test(withoutBrand) ? withoutBrand : text;
}
