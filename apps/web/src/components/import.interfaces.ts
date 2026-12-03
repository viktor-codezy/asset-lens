import type { AssetResponse, ImportResponse, SheetResponse } from "@asset-lens/contracts";

export interface AssetRow {
  key: string;
  asset: AssetResponse;
  sheet: SheetResponse;
}

export interface UnsavedImport {
  unsavedImport: ImportResponse | null;
  setUnsavedImport: (result: ImportResponse) => void;
}
