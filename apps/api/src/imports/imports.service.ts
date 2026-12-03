import type { ColumnMapping, ImportResponse, ImportSummary } from "@asset-lens/contracts";
import {
  extractSheets,
  readSpreadsheet,
  reextractTable,
  SpreadsheetError,
  type LearnedMappings,
} from "@asset-lens/extraction-engine";
import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { DatabaseConnectionService } from "../database/databaseConnection.service";
import { LearnedMappingsService } from "../mappings/learnedMappings.service";
import type { UpdateMappingDto } from "./dto/updateMapping.dto";
import { toImportResponse } from "./importMapper";
import { ImportsRepository } from "./imports.repository";
import { HISTORY_LIMIT } from "./import.constants";

@Injectable()
export class ImportsService {
  private readonly logger = new Logger(ImportsService.name);

  constructor(
    private readonly importsRepository: ImportsRepository,
    private readonly learnedMappings: LearnedMappingsService,
    private readonly databaseConnection: DatabaseConnectionService,
  ) {}

  async importFile(fileName: string, content: Buffer): Promise<ImportResponse> {
    const canSave = await this.databaseConnection.isAvailable();
    const tables = await this.extract(fileName, content, canSave);
    if (canSave) {
      try {
        const importId = await this.importsRepository.saveCompleted(fileName, content.length, tables);
        return await this.getImport(importId);
      } catch (error) {
        this.logger.error("The import could not be saved", error instanceof Error ? error.stack : undefined);
      }
    }
    return toImportResponse(
      null,
      fileName,
      new Date(),
      tables.map((table) => ({ ...table, id: null, assetIds: [] })),
    );
  }

  private async extract(fileName: string, content: Buffer, canSave: boolean) {
    try {
      const sheets = await readSpreadsheet(fileName, content);
      return extractSheets(sheets, canSave ? await this.loadLearnedMappings() : new Map());
    } catch (error) {
      if (canSave && error instanceof SpreadsheetError) {
        await this.importsRepository.saveFailed(fileName, content.length, error.message).catch(() => undefined);
      }
      throw error;
    }
  }

  private async loadLearnedMappings(): Promise<LearnedMappings> {
    return this.learnedMappings.findAll().catch(() => new Map());
  }

  async listImports(): Promise<ImportSummary[]> {
    await this.databaseConnection.requireAvailable();
    return this.importsRepository.listRecent(HISTORY_LIMIT);
  }

  async getImport(importId: string): Promise<ImportResponse> {
    await this.databaseConnection.requireAvailable();
    const savedImport = await this.importsRepository.findImport(importId);
    if (!savedImport) throw new NotFoundException("This import does not exist.");
    return toImportResponse(
      savedImport.id,
      savedImport.fileName,
      savedImport.createdAt,
      await this.importsRepository.loadTables(importId),
    );
  }

  async deleteImport(importId: string): Promise<void> {
    await this.databaseConnection.requireAvailable();
    if (!(await this.importsRepository.deleteImport(importId)))
      throw new NotFoundException("This import does not exist.");
  }

  async updateMapping(importId: string, request: UpdateMappingDto): Promise<ImportResponse> {
    await this.databaseConnection.requireAvailable();
    const table = (await this.importsRepository.loadTables(importId)).find(
      (candidate) => candidate.id === request.sheetId,
    );
    if (!table) throw new NotFoundException("This sheet does not exist in this import.");

    const choices = new Map(request.columns.map((column) => [column.columnIndex, column.targetField]));
    const knownColumns = new Set(table.columnMappings.map((mapping) => mapping.columnIndex));
    if ([...choices.keys()].some((columnIndex) => !knownColumns.has(columnIndex))) {
      throw new BadRequestException("One of the columns does not exist in this sheet.");
    }

    const changedMappings: ColumnMapping[] = [];
    const columnMappings = table.columnMappings.map((mapping): ColumnMapping => {
      const targetField = choices.get(mapping.columnIndex);
      if (!targetField || targetField === mapping.targetField) return mapping;
      const changed: ColumnMapping = { ...mapping, targetField, confidence: 1, source: "user" };
      changedMappings.push(changed);
      return changed;
    });
    const updatedTable = reextractTable({ ...table, columnMappings });

    await this.importsRepository.transaction(async (manager) => {
      await this.importsRepository.replaceSheetResults(manager, request.sheetId, updatedTable);
      if (!request.remember) return;
      for (const mapping of changedMappings) {
        if (mapping.headerText) await this.learnedMappings.remember(manager, mapping.headerText, mapping.targetField);
      }
    });
    return this.getImport(importId);
  }
}
