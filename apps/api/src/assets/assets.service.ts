import { formatStorage, type CoreField, type ImportResponse } from "@asset-lens/contracts";
import { Injectable, NotFoundException } from "@nestjs/common";
import { DataSource, type EntityManager } from "typeorm";
import { DatabaseConnectionService } from "../database/databaseConnection.service";
import { AssetEntity } from "../database/entities/asset.entity";
import { AssetFieldEvidenceEntity } from "../database/entities/assetFieldEvidence.entity";
import { AssetStorageEntity } from "../database/entities/assetStorage.entity";
import { ImportSheetEntity } from "../database/entities/importSheet.entity";
import { ImportsService } from "../imports/imports.service";
import { AssetsHelper } from "./assets.helper";
import type { UpdateAssetDto } from "./dto/updateAsset.dto";

@Injectable()
export class AssetsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly databaseConnection: DatabaseConnectionService,
    private readonly importsService: ImportsService,
  ) {}

  /** Returns the whole import, because one edit can add or clear duplicate warnings on other assets. */
  async updateAsset(assetId: string, request: UpdateAssetDto): Promise<ImportResponse> {
    await this.databaseConnection.requireAvailable();
    const asset = await this.dataSource.manager.findOneBy(AssetEntity, { id: assetId });
    if (!asset) throw new NotFoundException("This asset does not exist.");
    const drives = AssetsHelper.parseDrives(request.storageText);

    await this.dataSource.transaction(async (manager) => {
      const editedFields = AssetsHelper.applyChanges(asset, request);
      await manager.save(AssetEntity, asset);
      if (drives) {
        await manager.delete(AssetStorageEntity, { assetId });
        await manager.insert(
          AssetStorageEntity,
          drives.map((drive, position) => ({ ...drive, position, assetId })),
        );
        editedFields.push({ fieldName: "storage", value: drives.length > 0 ? formatStorage(drives) : null });
      }
      for (const { fieldName, value } of editedFields) await this.recordEdit(manager, assetId, fieldName, value);
    });

    const sheet = await this.dataSource.manager.findOneByOrFail(ImportSheetEntity, { id: asset.importSheetId });
    return this.importsService.getImport(sheet.assetImportId);
  }

  private async recordEdit(
    manager: EntityManager,
    assetId: string,
    fieldName: CoreField,
    value: string | number | null,
  ): Promise<void> {
    await manager.delete(AssetFieldEvidenceEntity, { assetId, fieldName });
    if (value === null) return;
    await manager.insert(AssetFieldEvidenceEntity, {
      assetId,
      fieldName,
      sourceColumnIndex: null,
      sourceText: null,
      confidence: 1,
      reason: "Edited by you",
    });
  }
}
