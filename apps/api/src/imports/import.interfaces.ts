import type { ColumnMapping, ExtractedTable } from "@asset-lens/contracts";

export interface IdentifiedTable extends ExtractedTable {
  id: string | null;
  /** Same order as `assets`. Empty when nothing was saved. */
  assetIds: string[];
}

export interface ColumnChoicesResult {
  /** Every column, with the user's choices applied. */
  columnMappings: ColumnMapping[];
  /** Only the columns whose meaning changed. */
  changedMappings: ColumnMapping[];
}
