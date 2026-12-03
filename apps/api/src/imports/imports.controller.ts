import { importToCsv, type ImportResponse, type ImportSummary } from "@asset-lens/contracts";
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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
import { ExportQueryDto } from "./dto/exportQuery.dto";
import { UpdateMappingDto } from "./dto/updateMapping.dto";
import { ImportsService } from "./imports.service";
import { MAX_FILE_BYTES } from "./import.constants";

@ApiTags("imports")
@Controller("imports")
export class ImportsController {
  constructor(private readonly importsService: ImportsService) {}

  @Post()
  @ApiConsumes("multipart/form-data")
  @ApiBody({ schema: { type: "object", properties: { file: { type: "string", format: "binary" } } } })
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_FILE_BYTES, files: 1 } }))
  upload(@UploadedFile() file: Express.Multer.File | undefined): Promise<ImportResponse> {
    if (!file) throw new BadRequestException("Please choose a file.");
    return this.importsService.importFile(decodeFileName(file.originalname), file.buffer);
  }

  @Get()
  list(): Promise<ImportSummary[]> {
    return this.importsService.listImports();
  }

  @Get(":importId")
  findOne(@Param("importId", ParseUUIDPipe) importId: string): Promise<ImportResponse> {
    return this.importsService.getImport(importId);
  }

  @Delete(":importId")
  @HttpCode(204)
  remove(@Param("importId", ParseUUIDPipe) importId: string): Promise<void> {
    return this.importsService.deleteImport(importId);
  }

  @Patch(":importId/mapping")
  updateMapping(
    @Param("importId", ParseUUIDPipe) importId: string,
    @Body() request: UpdateMappingDto,
  ): Promise<ImportResponse> {
    return this.importsService.updateMapping(importId, request);
  }

  @Get(":importId/export")
  async export(
    @Param("importId", ParseUUIDPipe) importId: string,
    @Query() { format }: ExportQueryDto,
    @Res() response: Response,
  ): Promise<void> {
    const result = await this.importsService.getImport(importId);
    const isCsv = format === "csv";
    response.attachment(`assets.${format}`);
    response.type(isCsv ? "text/csv; charset=utf-8" : "application/json");
    // The byte order mark makes Excel read accents correctly.
    response.send(isCsv ? `\ufeff${importToCsv(result)}` : JSON.stringify(result, null, 2));
  }
}

/** Multer reads names as Latin-1, which breaks Vietnamese and other accented names. */
function decodeFileName(originalName: string): string {
  const decoded = Buffer.from(originalName, "latin1").toString("utf8");
  return decoded.includes("�") ? originalName : decoded;
}
