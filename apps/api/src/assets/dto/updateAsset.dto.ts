import { ASSET_TYPES, type AssetType, type UpdateAssetRequest } from "@asset-lens/contracts";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { Transform, type TransformFnParams } from "class-transformer";
import { IsIn, IsNumber, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from "class-validator";

const emptyToNull = ({ value }: TransformFnParams): unknown =>
  typeof value === "string" ? value.trim() || null : value;

/** null clears a value; leaving a field out keeps it. */
export class UpdateAssetDto implements UpdateAssetRequest {
  @ApiPropertyOptional({ enum: ASSET_TYPES })
  @ValidateIf((dto: UpdateAssetDto) => dto.assetType !== undefined)
  @IsIn(ASSET_TYPES)
  assetType?: AssetType;

  @ApiPropertyOptional({ type: String, nullable: true })
  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  manufacturer?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  model?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  serialNumber?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cpu?: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100_000)
  ramGb?: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0.1)
  @Max(200)
  screenSizeInches?: number | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: "2x 1TB SSD" })
  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  storageText?: string | null;
}
