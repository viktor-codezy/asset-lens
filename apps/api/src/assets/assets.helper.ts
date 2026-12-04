import { isComputerType, type StorageDrive } from "@asset-lens/contracts";
import { parseStorage } from "@asset-lens/extraction-engine";
import { BadRequestException } from "@nestjs/common";
import type { AssetEntity } from "../database/entities/asset.entity";
import type { EditedField } from "./asset.interfaces";
import type { UpdateAssetDto } from "./dto/updateAsset.dto";

export class AssetsHelper {
  /** null means the user did not touch the storage. An empty list means they cleared it. */
  static parseDrives(storageText: string | null | undefined): StorageDrive[] | null {
    if (storageText === undefined) return null;
    if (storageText === null) return [];
    const parsed = parseStorage(storageText);
    if (!parsed) throw new BadRequestException('Storage could not be read. Try something like "2x 1TB SSD".');
    return parsed.value;
  }

  /** Writes the sent values into the given asset, and lists what was sent. */
  static applyChanges(asset: AssetEntity, request: UpdateAssetDto): EditedField[] {
    const edited: EditedField[] = [];
    if (request.assetType !== undefined) {
      asset.assetType = request.assetType;
      asset.isComputer = isComputerType(request.assetType);
      edited.push({ fieldName: "asset_type", value: request.assetType });
    }
    if (request.manufacturer !== undefined)
      edited.push({ fieldName: "manufacturer", value: (asset.manufacturer = request.manufacturer) });
    if (request.model !== undefined) edited.push({ fieldName: "model", value: (asset.model = request.model) });
    if (request.serialNumber !== undefined)
      edited.push({ fieldName: "serial_number", value: (asset.serialNumber = request.serialNumber) });
    if (request.cpu !== undefined) edited.push({ fieldName: "cpu", value: (asset.cpu = request.cpu) });
    if (request.ramGb !== undefined) edited.push({ fieldName: "ram", value: (asset.ramGb = request.ramGb) });
    if (request.screenSizeInches !== undefined) {
      edited.push({ fieldName: "screen_size", value: (asset.screenSizeInches = request.screenSizeInches) });
    }
    return edited;
  }
}
