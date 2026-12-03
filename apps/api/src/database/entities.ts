import { AppUserEntity } from "../auth/appUser.entity";
import { AssetImportEntity } from "../imports/entities/assetImport.entity";
import { ImportSheetEntity } from "../imports/entities/importSheet.entity";
import { ColumnMappingEntity } from "../imports/entities/columnMapping.entity";
import { AssetEntity } from "../assets/entities/asset.entity";
import { AssetStorageEntity } from "../assets/entities/assetStorage.entity";
import { AssetFieldEvidenceEntity } from "../assets/entities/assetFieldEvidence.entity";
import { LearnedMappingEntity } from "../mappings/learnedMapping.entity";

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
