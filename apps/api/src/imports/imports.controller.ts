import { importToCsv, type ImportResponse, type ImportSummary } from "@asset-lens/contracts";
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { errorMessage } from "../common/errorMessage";
import { ExportQueryDto } from "./dto/exportQuery.dto";
import { UpdateMappingDto } from "./dto/updateMapping.dto";
import { ImportsHelper } from "./imports.helper";
import { ImportsService } from "./imports.service";
import { MAX_FILE_BYTES } from "./import.constants";

@ApiTags("imports")
@Controller("imports")
export class ImportsController {
  private readonly logger = new Logger(ImportsController.name);

  constructor(private readonly importsService: ImportsService) {}

  @Post()
  @ApiConsumes("multipart/form-data")
  @ApiBody({ schema: { type: "object", properties: { file: { type: "string", format: "binary" } } } })
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_FILE_BYTES, files: 1 } }))
  async upload(@UploadedFile() file: Express.Multer.File | undefined): Promise<ImportResponse> {
    try {
      if (!file) throw new BadRequestException("Please choose a file.");
      const fileName = ImportsHelper.decodeFileName(file.originalname);
      this.logger.log(`Importing file "${fileName}" (${file.size} bytes)`);
      return await this.importsService.importFile(fileName, file.buffer);
    } catch (error) {
      this.logger.error(`Could not import the file: ${errorMessage(error)}`);
      throw error;
    }
  }

  @Get()
  async list(): Promise<ImportSummary[]> {
    try {
      this.logger.log("Listing imports");
      return await this.importsService.listImports();
    } catch (error) {
      this.logger.error(`Could not list imports: ${errorMessage(error)}`);
      throw error;
    }
  }

  @Get(":importId")
  async findOne(@Param("importId", ParseUUIDPipe) importId: string): Promise<ImportResponse> {
    try {
      this.logger.log(`Loading import ${importId}`);
      return await this.importsService.getImport(importId);
    } catch (error) {
      this.logger.error(`Could not load import ${importId}: ${errorMessage(error)}`);
      throw error;
    }
  }

  @Delete(":importId")
  @HttpCode(204)
  async remove(@Param("importId", ParseUUIDPipe) importId: string): Promise<void> {
    try {
      this.logger.log(`Deleting import ${importId}`);
      return await this.importsService.deleteImport(importId);
    } catch (error) {
      this.logger.error(`Could not delete import ${importId}: ${errorMessage(error)}`);
      throw error;
    }
  }

  @Patch(":importId/mapping")
  async updateMapping(
    @Param("importId", ParseUUIDPipe) importId: string,
    @Body() request: UpdateMappingDto,
  ): Promise<ImportResponse> {
    try {
      this.logger.log(`Updating the column mapping of import ${importId}`);
      return await this.importsService.updateMapping(importId, request);
    } catch (error) {
      this.logger.error(`Could not update the column mapping of import ${importId}: ${errorMessage(error)}`);
      throw error;
    }
  }

  @Get(":importId/export")
  async export(
    @Param("importId", ParseUUIDPipe) importId: string,
    @Query() { format }: ExportQueryDto,
    @Res() response: Response,
  ): Promise<void> {
    try {
      this.logger.log(`Exporting import ${importId} as ${format}`);
      const result = await this.importsService.getImport(importId);
      const isCsv = format === "csv";
      response.attachment(`assets.${format}`);
      response.type(isCsv ? "text/csv; charset=utf-8" : "application/json");
      // The byte order mark makes Excel read accents correctly.
      response.send(isCsv ? `\ufeff${importToCsv(result)}` : JSON.stringify(result, null, 2));
    } catch (error) {
      this.logger.error(`Could not export import ${importId}: ${errorMessage(error)}`);
      throw error;
    }
  }
}
