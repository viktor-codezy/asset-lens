import type { ColumnMapping, ExtractedAsset } from "@asset-lens/contracts";
import { BadRequestException } from "@nestjs/common";
import { ImportsHelper } from "./imports.helper";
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

describe("ImportsHelper.toImportResponse", () => {
  it("finds duplicates across sheets", () => {
    const response = ImportsHelper.toImportResponse("id", "a.xlsx", new Date(0), [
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
      ImportsHelper.toImportResponse(null, "a.csv", new Date(0), [table("A", "ABC12345", [])]).sheets[0]?.assets[0]?.id,
    ).toBeNull();
  });
});

describe("ImportsHelper.applyColumnChoices", () => {
  const mapping = (columnIndex: number, targetField: ColumnMapping["targetField"]): ColumnMapping => ({
    columnIndex,
    headerText: `Column ${columnIndex}`,
    targetField,
    confidence: 0.5,
    source: "heuristic",
  });
  const mappings = [mapping(0, "model"), mapping(1, "other")];

  it("changes only the chosen column and marks it as the user's", () => {
    const result = ImportsHelper.applyColumnChoices(mappings, [{ columnIndex: 1, targetField: "cpu" }]);
    const changed = { ...mapping(1, "cpu"), confidence: 1, source: "user" };
    expect(result).toEqual({ columnMappings: [mapping(0, "model"), changed], changedMappings: [changed] });
  });

  it("does not count a choice that is the same as before", () => {
    const result = ImportsHelper.applyColumnChoices(mappings, [{ columnIndex: 0, targetField: "model" }]);
    expect(result).toEqual({ columnMappings: mappings, changedMappings: [] });
  });

  it("leaves the given mappings untouched", () => {
    ImportsHelper.applyColumnChoices(mappings, [{ columnIndex: 0, targetField: "cpu" }]);
    expect(mappings).toEqual([mapping(0, "model"), mapping(1, "other")]);
  });

  it("refuses a column that is not in the sheet", () => {
    expect(() => ImportsHelper.applyColumnChoices(mappings, [{ columnIndex: 9, targetField: "cpu" }])).toThrow(
      new BadRequestException("One of the columns does not exist in this sheet."),
    );
  });
});
