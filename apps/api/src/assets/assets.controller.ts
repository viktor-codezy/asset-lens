import type { ImportResponse } from "@asset-lens/contracts";
import { Body, Controller, Logger, Param, ParseUUIDPipe, Patch } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { errorMessage } from "../common/errorMessage";
import { AssetsService } from "./assets.service";
import { UpdateAssetDto } from "./dto/updateAsset.dto";

@ApiTags("assets")
@Controller("assets")
export class AssetsController {
  private readonly logger = new Logger(AssetsController.name);

  constructor(private readonly assetsService: AssetsService) {}

  @Patch(":assetId")
  async update(
    @Param("assetId", ParseUUIDPipe) assetId: string,
    @Body() request: UpdateAssetDto,
  ): Promise<ImportResponse> {
    try {
      this.logger.log(`Updating asset ${assetId}`);
      return await this.assetsService.updateAsset(assetId, request);
    } catch (error) {
      this.logger.error(`Could not update asset ${assetId}: ${errorMessage(error)}`);
      throw error;
    }
  }
}
