import type { ExtractedAsset } from "@asset-lens/contracts";
import { toImportResponse } from "./importMapper";
import type { IdentifiedTable } from "./import.interfaces";

const asset = (serialNumber: string): ExtractedAsset => ({
  sourceRowIndex: 1,
  assetType: "laptop",
  isComputer: true,
  manufacturer: null,
  model: null,
  serialNumber,
  cpu: null,
  ramGb: null,
  screenSizeInches: null,
  storage: [],
  extraFields: {},
  evidence: [],
});
const table = (name: string, serialNumber: string, assetIds: string[]): IdentifiedTable => ({
  id: null,
  name,
  position: 0,
  firstRowIndex: 0,
  isTransposed: false,
  headerRowIndex: 0,
  rawCells: [],
  columnMappings: [],
  skippedRows: [],
  assets: [asset(serialNumber)],
  assetIds,
});

describe("toImportResponse", () => {
  it("finds duplicates across sheets", () => {
    const response = toImportResponse("id", "a.xlsx", new Date(0), [
      table("A", "ABC12345", ["1"]),
      table("B", "abc-12345", ["2"]),
    ]);
    expect(response.sheets.map((sheet) => sheet.assets[0]?.warnings[0]?.code)).toEqual([
      "duplicate_serial",
      "duplicate_serial",
    ]);
    expect(response.sheets.map((sheet) => sheet.assets[0]?.id)).toEqual(["1", "2"]);
  });

  it("leaves ids empty when nothing was saved", () => {
    expect(
      toImportResponse(null, "a.csv", new Date(0), [table("A", "ABC12345", [])]).sheets[0]?.assets[0]?.id,
    ).toBeNull();
  });
});
