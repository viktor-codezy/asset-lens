import type { ExtractedAsset } from "@asset-lens/contracts";
import { formatStorage } from "@asset-lens/contracts";
import { extractSheets } from "../src";

export function extractRows(rows: string[][], sheetName = "Sheet1") {
  const width = Math.max(...rows.map((row) => row.length));
  const padded = rows.map((row) => Array.from({ length: width }, (_, index) => row[index] ?? ""));
  return extractSheets([{ name: sheetName, rows: padded }]);
}

export function allAssets(rows: string[][], sheetName?: string): ExtractedAsset[] {
  return extractRows(rows, sheetName).flatMap((table) => table.assets);
}

export function summarize(asset: ExtractedAsset | undefined) {
  if (!asset) return null;
  return {
    type: asset.assetType,
    maker: asset.manufacturer,
    model: asset.model,
    serial: asset.serialNumber,
    cpu: asset.cpu,
    ram: asset.ramGb,
    storage: formatStorage(asset.storage),
    screen: asset.screenSizeInches,
  };
}
