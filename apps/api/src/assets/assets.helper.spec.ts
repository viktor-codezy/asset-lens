import type { AssetEntity } from "../database/entities/asset.entity";
import { AssetsHelper } from "./assets.helper";

describe("AssetsHelper.parseDrives", () => {
  it("tells untouched storage from cleared storage", () => {
    expect(AssetsHelper.parseDrives(undefined)).toBeNull();
    expect(AssetsHelper.parseDrives(null)).toEqual([]);
  });

  it("reads several drives", () => {
    expect(AssetsHelper.parseDrives("2x 1TB SSD")).toEqual([
      { driveQuantity: 2, capacityGb: 1000, driveType: "ssd", raidLevel: null },
    ]);
  });

  it("refuses text without a size", () => {
    expect(() => AssetsHelper.parseDrives("big")).toThrow("Storage could not be read");
  });
});

describe("AssetsHelper.applyChanges", () => {
  const makeAsset = () =>
    ({ assetType: "laptop", isComputer: true, model: "XPS", cpu: "i7", ramGb: 16 }) as AssetEntity;

  it("changes only the sent values", () => {
    const asset = makeAsset();
    expect(AssetsHelper.applyChanges(asset, { ramGb: 32 })).toEqual([{ fieldName: "ram", value: 32 }]);
    expect(asset).toEqual({ ...makeAsset(), ramGb: 32 });
  });

  it("clears a value sent as null", () => {
    const asset = makeAsset();
    expect(AssetsHelper.applyChanges(asset, { cpu: null })).toEqual([{ fieldName: "cpu", value: null }]);
    expect(asset.cpu).toBeNull();
  });

  it("decides again whether it is a computer when the type changes", () => {
    const asset = makeAsset();
    AssetsHelper.applyChanges(asset, { assetType: "monitor" });
    expect(asset).toMatchObject({ assetType: "monitor", isComputer: false });
  });

  it("does nothing for an empty request", () => {
    const asset = makeAsset();
    expect(AssetsHelper.applyChanges(asset, {})).toEqual([]);
    expect(asset).toEqual(makeAsset());
  });
});
