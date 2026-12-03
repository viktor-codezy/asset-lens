import {
  formatStorage,
  isComputerType,
  type CoreField,
  type ImportResponse,
  type StorageDrive,
} from "@asset-lens/contracts";
import { parseStorage } from "@asset-lens/extraction-engine";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { DataSource, type EntityManager } from "typeorm";
import { DatabaseConnectionService } from "../database/databaseConnection.service";
import { ImportSheetEntity } from "../database/entities/importSheet.entity";
import { ImportsService } from "../imports/imports.service";
import type { UpdateAssetDto } from "./dto/updateAsset.dto";
import { AssetEntity } from "../database/entities/asset.entity";
import { AssetFieldEvidenceEntity } from "../database/entities/assetFieldEvidence.entity";
import { AssetStorageEntity } from "../database/entities/assetStorage.entity";
import type { EditedField } from "./asset.interfaces";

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
    const drives = parseDrives(request.storageText);

    await this.dataSource.transaction(async (manager) => {
      const editedFields = applyChanges(asset, request);
      await manager.save(AssetEntity, asset);
      if (drives) {
        await manager.delete(AssetStorageEntity, { assetId });
        await manager.insert(
          AssetStorageEntity,
          drives.map((drive, position) => ({ ...drive, position, assetId })),
        );
        editedFields.push({ fieldName: "storage", value: drives.length > 0 ? formatStorage(drives) : null });
      }
      for (const { fieldName, value } of editedFields) await recordEdit(manager, assetId, fieldName, value);
    });

    const sheet = await this.dataSource.manager.findOneByOrFail(ImportSheetEntity, { id: asset.importSheetId });
    return this.importsService.getImport(sheet.assetImportId);
  }
}

function parseDrives(storageText: string | null | undefined): StorageDrive[] | null {
  if (storageText === undefined) return null;
  if (storageText === null) return [];
  const parsed = parseStorage(storageText);
  if (!parsed) throw new BadRequestException('Storage could not be read. Try something like "2x 1TB SSD".');
  return parsed.value;
}

function applyChanges(asset: AssetEntity, request: UpdateAssetDto): EditedField[] {
  const edited: EditedField[] = [];
  if (request.assetType !== undefined) {
    asset.assetType = request.assetType;
    asset.isComputer = isComputerType(request.assetType);
    edited.push({ fieldName: "asset_type", value: request.assetType });
  }
  if (request.manufacturer !== undefined)
    edited.push({ fieldName: "manufacturer", value: (asset.manufacturer = request.manufacturer) });
  if (request.model !== undefined) edited.push({ fieldName: "model", value: (asset.model = request.model) });
  if (request.serialNumber !== undefined)
    edited.push({ fieldName: "serial_number", value: (asset.serialNumber = request.serialNumber) });
  if (request.cpu !== undefined) edited.push({ fieldName: "cpu", value: (asset.cpu = request.cpu) });
  if (request.ramGb !== undefined) edited.push({ fieldName: "ram", value: (asset.ramGb = request.ramGb) });
  if (request.screenSizeInches !== undefined) {
    edited.push({ fieldName: "screen_size", value: (asset.screenSizeInches = request.screenSizeInches) });
  }
  return edited;
}

async function recordEdit(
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
