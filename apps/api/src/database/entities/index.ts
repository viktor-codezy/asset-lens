import { AppUserEntity } from "./appUser.entity";
import { AssetImportEntity } from "./assetImport.entity";
import { ImportSheetEntity } from "./importSheet.entity";
import { ColumnMappingEntity } from "./columnMapping.entity";
import { AssetEntity } from "./asset.entity";
import { AssetStorageEntity } from "./assetStorage.entity";
import { AssetFieldEvidenceEntity } from "./assetFieldEvidence.entity";
import { LearnedMappingEntity } from "./learnedMapping.entity";

export const entities = [
  AssetImportEntity,
  ImportSheetEntity,
  ColumnMappingEntity,
  AssetEntity,
  AssetStorageEntity,
  AssetFieldEvidenceEntity,
  LearnedMappingEntity,
  AppUserEntity,
];
