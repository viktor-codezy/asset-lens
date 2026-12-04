import type { ColumnMapping, ExtractedTable } from "@asset-lens/contracts";
import type { AssetEntity } from "../database/entities/asset.entity";
import type { AssetFieldEvidenceEntity } from "../database/entities/assetFieldEvidence.entity";
import type { AssetStorageEntity } from "../database/entities/assetStorage.entity";
import type { ColumnMappingEntity } from "../database/entities/columnMapping.entity";
import type { ImportSheetEntity } from "../database/entities/importSheet.entity";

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

export interface SavedImportRows {
  sheets: ImportSheetEntity[];
  mappings: ColumnMappingEntity[];
  assets: AssetEntity[];
  drives: AssetStorageEntity[];
  evidence: AssetFieldEvidenceEntity[];
}
