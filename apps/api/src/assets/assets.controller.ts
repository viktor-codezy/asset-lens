import type { ImportResponse } from "@asset-lens/contracts";
import { Body, Controller, Param, ParseUUIDPipe, Patch } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AssetsService } from "./assets.service";
import { UpdateAssetDto } from "./dto/updateAsset.dto";

@ApiTags("assets")
@Controller("assets")
export class AssetsController {
  constructor(private readonly assetsService: AssetsService) {}

  @Patch(":assetId")
  update(@Param("assetId", ParseUUIDPipe) assetId: string, @Body() request: UpdateAssetDto): Promise<ImportResponse> {
    return this.assetsService.updateAsset(assetId, request);
  }
}
