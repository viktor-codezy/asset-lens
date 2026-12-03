import type { ColumnMapping, ExtractedAsset, ExtractedTable, ImportSummary, SkippedRow } from "@asset-lens/contracts";
import { Injectable } from "@nestjs/common";
import { DataSource, In, type EntityManager, type ObjectLiteral, type EntityTarget, type DeepPartial } from "typeorm";
import { AssetEntity } from "../assets/entities/asset.entity";
import { AssetFieldEvidenceEntity } from "../assets/entities/assetFieldEvidence.entity";
import { AssetStorageEntity } from "../assets/entities/assetStorage.entity";
import { AssetImportEntity } from "./entities/assetImport.entity";
import { ColumnMappingEntity } from "./entities/columnMapping.entity";
import { ImportSheetEntity } from "./entities/importSheet.entity";
import type { IdentifiedTable } from "./importMapper";

/** Postgres allows 65,535 parameters per statement, so large inserts go in pieces. */
const INSERT_CHUNK_SIZE = 1000;

async function insertInChunks<Entity extends ObjectLiteral>(
  manager: EntityManager,
  target: EntityTarget<Entity>,
  rows: DeepPartial<Entity>[],
): Promise<string[]> {
  const ids: string[] = [];
  for (let start = 0; start < rows.length; start += INSERT_CHUNK_SIZE) {
    const chunk = rows.slice(start, start + INSERT_CHUNK_SIZE);
    const result = await manager
      .createQueryBuilder()
      .insert()
      .into(target)
      .values(chunk as never)
      .execute();
    ids.push(...result.identifiers.map((identifier) => String(identifier["id"])));
  }
  return ids;
}

function groupBy<Row>(rows: Row[], key: (row: Row) => string): Map<string, Row[]> {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

@Injectable()
export class ImportsRepository {
  constructor(private readonly dataSource: DataSource) {}

  transaction<Result>(work: (manager: EntityManager) => Promise<Result>): Promise<Result> {
    return this.dataSource.transaction(work);
  }

  async saveCompleted(fileName: string, fileSizeBytes: number, tables: ExtractedTable[]): Promise<string> {
    return this.transaction(async (manager) => {
      const savedImport = await manager.save(AssetImportEntity, {
        fileName,
        fileSizeBytes,
        status: "completed",
        errorMessage: null,
      });
      for (const { columnMappings, assets, ...sheet } of tables) {
        const [sheetId] = await insertInChunks(manager, ImportSheetEntity, [
          { ...sheet, assetImportId: savedImport.id },
        ]);
        if (!sheetId) throw new Error("The sheet was not saved");
        await this.insertMappings(manager, sheetId, columnMappings);
        await this.insertAssets(manager, sheetId, assets);
      }
      return savedImport.id;
    });
  }

  async saveFailed(fileName: string, fileSizeBytes: number, errorMessage: string): Promise<void> {
    await this.dataSource
      .getRepository(AssetImportEntity)
      .insert({ fileName, fileSizeBytes, status: "failed", errorMessage });
  }

  async replaceSheetResults(manager: EntityManager, sheetId: string, table: ExtractedTable): Promise<void> {
    await manager.delete(ColumnMappingEntity, { importSheetId: sheetId });
    await manager.delete(AssetEntity, { importSheetId: sheetId });
    await manager.update(ImportSheetEntity, sheetId, { skippedRows: table.skippedRows as SkippedRow[] });
    await this.insertMappings(manager, sheetId, table.columnMappings);
    await this.insertAssets(manager, sheetId, table.assets);
  }

  private async insertMappings(manager: EntityManager, sheetId: string, mappings: ColumnMapping[]): Promise<void> {
    await insertInChunks(
      manager,
      ColumnMappingEntity,
      mappings.map((mapping) => ({ ...mapping, importSheetId: sheetId })),
    );
  }

  private async insertAssets(manager: EntityManager, sheetId: string, assets: ExtractedAsset[]): Promise<void> {
    const assetIds = await insertInChunks(
      manager,
      AssetEntity,
      assets.map(({ storage: _storage, evidence: _evidence, ...asset }) => ({ ...asset, importSheetId: sheetId })),
    );
    const drives = assets.flatMap((asset, index) =>
      asset.storage.map((drive, position) => ({ ...drive, position, assetId: assetIds[index] })),
    );
    const evidence = assets.flatMap((asset, index) =>
      asset.evidence.map((item) => ({ ...item, assetId: assetIds[index] })),
    );
    await insertInChunks(manager, AssetStorageEntity, drives);
    await insertInChunks(manager, AssetFieldEvidenceEntity, evidence);
  }

  async listRecent(limit: number): Promise<ImportSummary[]> {
    const { entities, raw } = await this.dataSource
      .getRepository(AssetImportEntity)
      .createQueryBuilder("asset_import")
      .addSelect(
        (query) =>
          query
            .select("COUNT(*)")
            .from(AssetEntity, "asset")
            .innerJoin(ImportSheetEntity, "sheet", "sheet.id = asset.importSheetId")
            .where("sheet.assetImportId = asset_import.id"),
        "asset_count",
      )
      .orderBy("asset_import.createdAt", "DESC")
      .take(limit)
      .getRawAndEntities<{ asset_count: string }>();
    return entities.map((item, index) => ({
      id: item.id,
      fileName: item.fileName,
      status: item.status,
      errorMessage: item.errorMessage,
      assetCount: Number(raw[index]?.asset_count ?? 0),
      createdAt: item.createdAt.toISOString(),
    }));
  }

  findImport(importId: string): Promise<AssetImportEntity | null> {
    return this.dataSource.getRepository(AssetImportEntity).findOneBy({ id: importId });
  }

  async deleteImport(importId: string): Promise<boolean> {
    const result = await this.dataSource.getRepository(AssetImportEntity).delete(importId);
    return (result.affected ?? 0) > 0;
  }

  async loadTables(importId: string): Promise<IdentifiedTable[]> {
    const manager = this.dataSource.manager;
    const sheets = await manager.find(ImportSheetEntity, {
      where: { assetImportId: importId },
      order: { position: "ASC" },
    });
    if (sheets.length === 0) return [];
    const sheetIds = sheets.map((sheet) => sheet.id);
    const [mappings, assets, drives, evidence] = await Promise.all([
      manager.find(ColumnMappingEntity, { where: { importSheetId: In(sheetIds) }, order: { columnIndex: "ASC" } }),
      manager.find(AssetEntity, { where: { importSheetId: In(sheetIds) }, order: { sourceRowIndex: "ASC" } }),
      manager.find(AssetStorageEntity, {
        where: { asset: { importSheetId: In(sheetIds) } },
        order: { position: "ASC" },
      }),
      manager.find(AssetFieldEvidenceEntity, { where: { asset: { importSheetId: In(sheetIds) } } }),
    ]);
    const mappingsBySheet = groupBy(mappings, (mapping) => mapping.importSheetId);
    const assetsBySheet = groupBy(assets, (asset) => asset.importSheetId);
    const drivesByAsset = groupBy(drives, (drive) => drive.assetId);
    const evidenceByAsset = groupBy(evidence, (item) => item.assetId);

    return sheets.map((sheet) => {
      const sheetAssets = assetsBySheet.get(sheet.id) ?? [];
      return {
        id: sheet.id,
        name: sheet.name,
        position: sheet.position,
        firstRowIndex: sheet.firstRowIndex,
        isTransposed: sheet.isTransposed,
        headerRowIndex: sheet.headerRowIndex,
        rawCells: sheet.rawCells,
        skippedRows: sheet.skippedRows,
        columnMappings: (mappingsBySheet.get(sheet.id) ?? []).map(
          ({ columnIndex, headerText, targetField, confidence, source }) => ({
            columnIndex,
            headerText,
            targetField,
            confidence,
            source,
          }),
        ),
        assetIds: sheetAssets.map((asset) => asset.id),
        assets: sheetAssets.map((asset) => ({
          sourceRowIndex: asset.sourceRowIndex,
          assetType: asset.assetType,
          isComputer: asset.isComputer,
          manufacturer: asset.manufacturer,
          model: asset.model,
          serialNumber: asset.serialNumber,
          cpu: asset.cpu,
          ramGb: asset.ramGb,
          screenSizeInches: asset.screenSizeInches,
          extraFields: asset.extraFields,
          storage: (drivesByAsset.get(asset.id) ?? []).map(({ driveQuantity, capacityGb, driveType, raidLevel }) => ({
            driveQuantity,
            capacityGb,
            driveType,
            raidLevel,
          })),
          evidence: (evidenceByAsset.get(asset.id) ?? []).map(
            ({ fieldName, sourceColumnIndex, sourceText, confidence, reason }) => ({
              fieldName,
              sourceColumnIndex,
              sourceText,
              confidence,
              reason,
            }),
          ),
        })),
      };
    });
  }
}
