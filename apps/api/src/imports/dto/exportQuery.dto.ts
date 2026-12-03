import { ApiProperty } from "@nestjs/swagger";
import { IsIn } from "class-validator";

export class ExportQueryDto {
  @ApiProperty({ enum: ["csv", "json"] })
  @IsIn(["csv", "json"])
  format: "csv" | "json";
}
