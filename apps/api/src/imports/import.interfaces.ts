import type { ExtractedTable } from "@asset-lens/contracts";

export interface IdentifiedTable extends ExtractedTable {
  id: string | null;
  /** Same order as `assets`. Empty when nothing was saved. */
  assetIds: string[];
}
