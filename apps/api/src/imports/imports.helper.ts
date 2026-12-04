import type { ColumnMapping, ImportResponse, SheetResponse, UpdateMappingRequest } from "@asset-lens/contracts";
import { computeWarnings } from "@asset-lens/extraction-engine";
import { BadRequestException } from "@nestjs/common";
import type { ColumnChoicesResult, IdentifiedTable } from "./import.interfaces";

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
}
