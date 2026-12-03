import type { ExtractedTable, ImportResponse, SheetResponse } from "@asset-lens/contracts";
import { computeWarnings } from "@asset-lens/extraction-engine";

export interface IdentifiedTable extends ExtractedTable {
  id: string | null;
  /** Same order as `assets`. Empty when nothing was saved. */
  assetIds: string[];
}

export function toImportResponse(
  id: string | null,
  fileName: string,
  createdAt: Date,
  tables: IdentifiedTable[],
): ImportResponse {
  // Warnings look across all sheets, because duplicates often sit on an old tab.
  const warnings = computeWarnings(tables.flatMap((table) => table.assets));
  let warningIndex = 0;
  const sheets = tables.map(({ assetIds, ...table }): SheetResponse => ({
    ...table,
    assets: table.assets.map((asset, assetIndex) => ({
      ...asset,
      id: assetIds[assetIndex] ?? null,
      warnings: warnings[warningIndex++] ?? [],
    })),
  }));
  return { id, fileName, createdAt: createdAt.toISOString(), sheets };
}
