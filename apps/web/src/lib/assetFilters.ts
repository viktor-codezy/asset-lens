import { formatStorage, type AssetResponse, type CoreField, type ImportResponse } from "@asset-lens/contracts";
import type { AssetRow } from "@/components/import.interfaces";
import type { AssetFilter } from "./assetFilter.interfaces";

export function matchesFilter(asset: AssetResponse, filter: AssetFilter): boolean {
  if (filter === "computers") return asset.isComputer === true;
  if (filter === "not_computers") return asset.isComputer === false;
  if (filter === "to_check") return asset.warnings.length > 0;
  return true;
}

export function matchesSearch(asset: AssetResponse, search: string): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = [
    asset.assetType,
    asset.manufacturer,
    asset.model,
    asset.serialNumber,
    asset.cpu,
    asset.ramGb && `${asset.ramGb} GB`,
    formatStorage(asset.storage),
    ...Object.values(asset.extraFields),
  ]
    .join(" ")
    .toLowerCase();
  return words.every((word) => text.includes(word));
}

export function countByFilter(result: ImportResponse): Record<AssetFilter, number> {
  const assets = result.sheets.flatMap((sheet) => sheet.assets);
  const count = (filter: AssetFilter) => assets.filter((asset) => matchesFilter(asset, filter)).length;
  return {
    all: assets.length,
    computers: count("computers"),
    not_computers: count("not_computers"),
    to_check: count("to_check"),
  };
}

export function displayValue(asset: AssetResponse, field: CoreField): string | null {
  switch (field) {
    case "asset_type":
      return asset.assetType;
    case "manufacturer":
      return asset.manufacturer;
    case "model":
      return asset.model;
    case "serial_number":
      return asset.serialNumber;
    case "cpu":
      return asset.cpu;
    case "ram":
      return asset.ramGb === null ? null : `${asset.ramGb} GB`;
    case "storage":
      return formatStorage(asset.storage) || null;
    case "screen_size":
      return asset.screenSizeInches === null ? null : `${asset.screenSizeInches}″`;
  }
}

export function toAssetRows(result: ImportResponse): AssetRow[] {
  return result.sheets.flatMap((sheet) =>
    sheet.assets.map((asset) => ({ key: `${sheet.position}-${asset.sourceRowIndex}`, asset, sheet })),
  );
}
