import type { ColumnMapping, ImportResponse, SheetResponse, UpdateMappingRequest } from "@asset-lens/contracts";
import { computeWarnings } from "@asset-lens/extraction-engine";
import { BadRequestException } from "@nestjs/common";
import type { ColumnChoicesResult, IdentifiedTable, SavedImportRows } from "./import.interfaces";

export class ImportsHelper {
  static toImportResponse(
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

  /** Replaces the meaning of the columns the user chose. Does not change the given mappings. */
  static applyColumnChoices(
    currentMappings: ColumnMapping[],
    columns: UpdateMappingRequest["columns"],
  ): ColumnChoicesResult {
    const choices = new Map(columns.map((column) => [column.columnIndex, column.targetField]));
    const knownColumns = new Set(currentMappings.map((mapping) => mapping.columnIndex));
    if ([...choices.keys()].some((columnIndex) => !knownColumns.has(columnIndex))) {
      throw new BadRequestException("One of the columns does not exist in this sheet.");
    }

    const changedMappings: ColumnMapping[] = [];
    const columnMappings = currentMappings.map((mapping): ColumnMapping => {
      const targetField = choices.get(mapping.columnIndex);
      if (!targetField || targetField === mapping.targetField) return mapping;
      const changed: ColumnMapping = { ...mapping, targetField, confidence: 1, source: "user" };
      changedMappings.push(changed);
      return changed;
    });
    return { columnMappings, changedMappings };
  }

  /** Joins rows from five tables back into the shape the extraction engine made. */
  static toIdentifiedTables({ sheets, mappings, assets, drives, evidence }: SavedImportRows): IdentifiedTable[] {
    const mappingsBySheet = ImportsHelper.groupBy(mappings, (mapping) => mapping.importSheetId);
    const assetsBySheet = ImportsHelper.groupBy(assets, (asset) => asset.importSheetId);
    const drivesByAsset = ImportsHelper.groupBy(drives, (drive) => drive.assetId);
    const evidenceByAsset = ImportsHelper.groupBy(evidence, (item) => item.assetId);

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

  /** Multer reads names as Latin-1, which breaks Vietnamese and other accented names. */
  static decodeFileName(originalName: string): string {
    const decoded = Buffer.from(originalName, "latin1").toString("utf8");
    return decoded.includes("�") ? originalName : decoded;
  }

  private static groupBy<Row>(rows: Row[], key: (row: Row) => string): Map<string, Row[]> {
    const groups = new Map<string, Row[]>();
    for (const row of rows) {
      const group = groups.get(key(row));
      if (group) group.push(row);
      else groups.set(key(row), [row]);
    }
    return groups;
  }
}
