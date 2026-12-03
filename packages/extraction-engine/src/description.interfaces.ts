import type { AssetType, StorageDrive } from "@asset-lens/contracts";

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
