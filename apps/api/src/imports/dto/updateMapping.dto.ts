import { TARGET_FIELDS, type TargetField, type UpdateMappingRequest } from "@asset-lens/contracts";
import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from "class-validator";

export class ColumnChoiceDto {
  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  columnIndex: number;

  @ApiProperty({ enum: TARGET_FIELDS })
  @IsIn(TARGET_FIELDS)
  targetField: TargetField;
}

export class UpdateMappingDto implements UpdateMappingRequest {
  @ApiProperty()
  @IsUUID()
  sheetId: string;

  @ApiProperty({ type: [ColumnChoiceDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20_000)
  @ArrayUnique((column: ColumnChoiceDto) => column?.columnIndex)
  @ValidateNested({ each: true })
  @Type(() => ColumnChoiceDto)
  columns: ColumnChoiceDto[];

  @ApiProperty({ description: "Use these choices for future files with the same headers" })
  @IsBoolean()
  remember: boolean;
}
