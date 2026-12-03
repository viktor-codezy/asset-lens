import type { AssetType, DriveType } from "@asset-lens/contracts";

export interface TextSpan {
  start: number;
  end: number;
}

export interface FoundValue<Value> extends TextSpan {
  value: Value;
}

export interface ProductLine {
  pattern: RegExp;
  manufacturer: string;
  assetType: AssetType;
}

export interface Capacity extends TextSpan {
  quantity: number;
  capacityGb: number;
  isTerabytes: boolean;
  hint: "ram" | "storage" | null;
  driveType: DriveType;
}

export type CapacityUnit = "MB" | "GB" | "TB";

export interface ParsedCapacity<Value> {
  value: Value;
  /** True when the unit was missing from both the cell and the header. */
  unitWasGuessed: boolean;
}
