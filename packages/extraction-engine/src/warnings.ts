import type { AssetWarning, ExtractedAsset } from "@asset-lens/contracts";
import { LOW_CONFIDENCE } from "./warning.constants";

function serialKey(serialNumber: string): string {
  return serialNumber.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Returns one list of warnings per asset, in the same order. Pass assets from all sheets to find duplicates across them. */
export function computeWarnings(assets: ExtractedAsset[]): AssetWarning[][] {
  const serialCounts = new Map<string, number>();
  for (const { serialNumber } of assets) {
    if (serialNumber) serialCounts.set(serialKey(serialNumber), (serialCounts.get(serialKey(serialNumber)) ?? 0) + 1);
  }

  return assets.map((asset) => {
    const warnings: AssetWarning[] = [];
    const { serialNumber, ramGb, isComputer } = asset;
    if (serialNumber && (serialCounts.get(serialKey(serialNumber)) ?? 0) > 1) {
      warnings.push({ code: "duplicate_serial", message: `Serial ${serialNumber} appears more than once` });
    }
    if (!serialNumber && isComputer !== false) warnings.push({ code: "missing_serial", message: "No serial number" });
    if (
      serialNumber &&
      (/^\d(?:\.\d+)?e\+?\d+$/i.test(serialNumber) || /^(.)\1+$/.test(serialNumber) || serialNumber.length < 4)
    ) {
      warnings.push({ code: "suspicious_serial", message: "Serial number does not look real" });
    }
    if (ramGb !== null && (ramGb < 1 || ramGb > 6144))
      warnings.push({ code: "unusual_ram", message: `${ramGb} GB of RAM is unusual` });
    if (isComputer === null)
      warnings.push({ code: "possible_non_computer", message: "Could not tell whether this is a computer" });
    const doubtfulFields = asset.evidence
      .filter((item) => item.confidence < LOW_CONFIDENCE)
      .map((item) => item.fieldName.replace("_", " "));
    if (doubtfulFields.length > 0)
      warnings.push({ code: "low_confidence", message: `Please check: ${doubtfulFields.join(", ")}` });
    return warnings;
  });
}
