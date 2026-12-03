import { importToCsv, type AssetResponse, type ImportResponse } from "@asset-lens/contracts";
import { describe, expect, it } from "vitest";
import { countByFilter, matchesSearch } from "./assetFilters";
import { safeReturnPath } from "./returnPath";
import { columnLetter, countOf, toLabel } from "./labels";

const asset: AssetResponse = {
  id: "1",
  sourceRowIndex: 1,
  assetType: "laptop",
  isComputer: true,
  manufacturer: "Dell",
  model: "Latitude 5420",
  serialNumber: "7HKQ2M3",
  cpu: "i7",
  ramGb: 16,
  screenSizeInches: 14,
  storage: [],
  extraFields: { location: "Sydney" },
  evidence: [],
  warnings: [],
};
const result = {
  id: "i",
  fileName: "a",
  createdAt: "",
  sheets: [
    {
      name: "S",
      assets: [
        asset,
        { ...asset, isComputer: null, warnings: [{ code: "missing_serial", message: "m" }] },
        { ...asset, isComputer: false },
      ],
    },
  ],
} as unknown as ImportResponse;

describe("filters", () => {
  it("counts each group", () =>
    expect(countByFilter(result)).toEqual({ all: 3, computers: 1, not_computers: 1, to_check: 1 }));
  it("needs every search word, in any field", () => {
    expect(matchesSearch(asset, "dell sydney 16 gb")).toBe(true);
    expect(matchesSearch(asset, "dell melbourne")).toBe(false);
  });
});

describe("labels", () => {
  it("names columns like Excel", () =>
    expect([0, 25, 26, 701, 702].map(columnLetter)).toEqual(["A", "Z", "AA", "ZZ", "AAA"]));
  it("reads well", () =>
    expect([toLabel("cpu"), toLabel("serial_number"), countOf(1, "row"), countOf(2, "row")]).toEqual([
      "CPU",
      "Serial number",
      "1 row",
      "2 rows",
    ]));
});

describe("CSV export", () => {
  it("puts one asset on each line", () => expect(importToCsv(result).split("\r\n")).toHaveLength(4));
});

describe("safeReturnPath", () => {
  it("keeps paths inside the app", () => expect(safeReturnPath("/imports/1")).toBe("/imports/1"));
  it.each([
    null,
    "",
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "javascript:alert(1)",
    "/login",
    "/\t/evil.test",
  ])("replaces %j", (path) => expect(safeReturnPath(path)).toBe("/"));
});
