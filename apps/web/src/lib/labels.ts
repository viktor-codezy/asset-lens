import type { AssetResponse } from "@asset-lens/contracts";
import type { AssetType, CoreField, TargetField } from "@asset-lens/contracts";
import { SPECIAL_LABELS } from "./label.constants";

export function toLabel(key: AssetType | TargetField | CoreField | string): string {
  if (SPECIAL_LABELS[key]) return SPECIAL_LABELS[key];
  const words = key.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** 0 → A, 25 → Z, 26 → AA, as in Excel. */
export function columnLetter(columnIndex: number): string {
  let letters = "";
  for (let remaining = columnIndex; remaining >= 0; remaining = Math.floor(remaining / 26) - 1) {
    letters = String.fromCharCode(65 + (remaining % 26)) + letters;
  }
  return letters;
}

export function countOf(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString("en")} ${count === 1 ? singular : plural}`;
}

/** For example "Laptop, Dell". */
export function assetSummary(asset: AssetResponse): string {
  return [toLabel(asset.assetType), asset.manufacturer].filter(Boolean).join(", ");
}
