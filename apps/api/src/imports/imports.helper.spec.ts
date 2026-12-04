import type { ColumnMapping, ExtractedAsset } from "@asset-lens/contracts";
import { BadRequestException } from "@nestjs/common";
import { ImportsHelper } from "./imports.helper";
import type { IdentifiedTable, SavedImportRows } from "./import.interfaces";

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

describe("ImportsHelper.toIdentifiedTables", () => {
  const sheet = (id: string) => ({ ...table(id, "unused", []), id, assetImportId: "import" });
  const row = (id: string, importSheetId: string) => ({ ...asset(`SN-${id}`), id, importSheetId });
  const drive = (assetId: string, capacityGb: number) => ({
    id: `drive-${capacityGb}`,
    assetId,
    position: 0,
    driveQuantity: 1,
    capacityGb,
    driveType: "ssd",
    raidLevel: null,
  });
  const join = (rows: object) =>
    ImportsHelper.toIdentifiedTables({
      sheets: [],
      mappings: [],
      assets: [],
      drives: [],
      evidence: [],
      ...rows,
    } as SavedImportRows);

  it("gives every asset to its own sheet, and every drive to its own asset", () => {
    const tables = join({
      sheets: [sheet("A"), sheet("B")],
      assets: [row("1", "B"), row("2", "A"), row("3", "B")],
      drives: [drive("3", 512), drive("1", 256), drive("3", 1000)],
    });
    expect(tables.map((item) => item.assetIds)).toEqual([["2"], ["1", "3"]]);
    expect(tables[1]?.assets.map((item) => item.storage.map((part) => part.capacityGb))).toEqual([[256], [512, 1000]]);
  });

  it("leaves database columns out of the result", () => {
    const [result] = join({ sheets: [sheet("A")], assets: [row("1", "A")], drives: [drive("1", 256)] });
    expect(result).not.toHaveProperty("assetImportId");
    expect(result?.assets[0]).not.toHaveProperty("importSheetId");
    expect(result?.assets[0]?.storage[0]).toEqual({
      driveQuantity: 1,
      capacityGb: 256,
      driveType: "ssd",
      raidLevel: null,
    });
  });

  it("accepts a sheet without assets", () => {
    expect(join({ sheets: [sheet("A")] })[0]).toMatchObject({ assets: [], assetIds: [], columnMappings: [] });
  });
});

describe("ImportsHelper.decodeFileName", () => {
  it("repairs accents that the upload library read as Latin-1", () => {
    const received = Buffer.from("máy tính.xlsx", "utf8").toString("latin1");
    expect(ImportsHelper.decodeFileName(received)).toBe("máy tính.xlsx");
  });

  it.each(["assets.csv", "caf\u00e9.csv"])("keeps %s, which is already right", (name) => {
    expect(ImportsHelper.decodeFileName(name)).toBe(name);
  });
});
