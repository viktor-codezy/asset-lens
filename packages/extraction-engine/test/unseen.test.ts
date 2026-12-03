import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { computeWarnings, extractSheets, readSpreadsheet } from "../src";
import { summarize } from "./helpers";

const folder = path.join(__dirname, "../../../fixtures/unseen");
async function extractFile(name: string) {
  const tables = extractSheets(await readSpreadsheet(name, readFileSync(path.join(folder, name))));
  return { tables, assets: tables.flatMap((table) => table.assets) };
}

type Expected = [
  type: string,
  maker: string | null,
  model: string | null,
  serial: string | null,
  cpu: string | null,
  ram: number | null,
  storage: string,
  screen: number | null,
];

// prettier-ignore
const EXPECTED_FILES: [file: string, rows: Expected[]][] = [
  ["01_numeric_cells.xlsx", [
    ["laptop", "Dell", "Latitude 7440", "4KD82N3", "i7-1365U", 16, "512 GB SSD", 14],
    ["laptop", "Lenovo", "ThinkPad X1 Carbon Gen 11", "PF4A1B2C", "i5-1335U", 32, "1 TB SSD", 14],
    ["desktop", "Dell", "OptiPlex 7010", "8HJ21M3", "i5-13500", 8, "256 GB SSD", null],
  ]],
  ["02_many_sheets.xlsx", [
    ["laptop", "Dell", "Latitude 5540", "7XQ91P3", "i5-1345U", 16, "512 GB NVMe", 15.6],
    ["laptop", "HP", "ProBook 450 G10", "5CD3280KLM", "i7-1355U", 16, "1 TB SSD", 15.6],
    ["server", "Dell", "PowerEdge R650", "BX71M93", "2x Xeon Gold 6338", 512, "6 x 1.92 TB SSD (RAID 10)", null],
    ["server", "HPE", "ProLiant DL360 Gen10", "CZ20410AB7", "Xeon Silver 4210R", 128, "2 x 480 GB SSD", null],
  ]],
  ["03_label_blocks.csv", [
    ["laptop", "Dell", "Latitude 5430", "6GH72K3", "i5-1245U", 16, "512 GB SSD", null],
    ["desktop", "HP", "EliteDesk 800 G9", "8CC3190XYZ", "i7-13700", 32, "1 TB SSD", null],
  ]],
  ["04_german.csv", [
    ["laptop", "Lenovo", "ThinkPad L14 Gen 4", "PF4XK2L9", "Ryzen 5 PRO 7530U", 16, "512 GB SSD", 14],
    ["laptop", "HP", "EliteBook 650 G10", "5CG3312QWE", "i5-1335U", 8, "256 GB SSD", 15.6],
    ["server", "Dell", "PowerEdge T350", "9KL31T3", "Xeon E-2314", 32, "2 x 2 TB HDD", null],
  ]],
  ["05_vietnamese.csv", [
    ["laptop", "ASUS", "ExpertBook B1400", "M8NXCV12345", "i5-1135G7", 8, "512 GB SSD", 14],
    ["desktop", "HP", "ProDesk 400 G7", "4CE1230QRS", "i5-10500", 16, "1 TB HDD", null],
    ["monitor", "Dell", "P2422H", "CN0ABC12345", null, null, "", 24],
    ["server", "Dell", "PowerEdge R750", "FQ81ZT3", "2x Xeon Silver 4314", 256, "4 x 960 GB SSD", null],
  ]],
  ["07_messy_values.csv", [
    ["laptop", "Dell", "LATITUDE 5520", "ABC1D23", "Intel Core i7-1185G7", 16, "500 GB", 15.6],
    ["laptop", "HP", "EliteBook 830 G7", "5CG0987ZZZ", "i5-10310U", 16, "256 GB SSD", 13.3],
    ["laptop", "Lenovo", "ThinkPad E15", "pf2ab34c", "AMD Ryzen 7 4700U", 16, "512 GB NVMe", 15.6],
    ["workstation", "Dell", "Precision 3650", "ABC1D23", "Xeon W-1350", 64, "512 GB SSD + 2 TB HDD", null],
    ["laptop", "Apple", "MacBook Pro 16", "C02ZK1ABMD6T", "M1 Max", 64, "1 TB", 16.2],
    ["laptop", "Acer", "TravelMate P2", null, "i3-1115G4", 4, "128 GB eMMC", 14],
  ]],
  ["08_tabs_odd_order.tsv.csv", [
    ["laptop", "Apple", "MacBook Air", "FVFJ12ABQ6L4", "Apple M2", 8, "256 GB", 13.6],
    ["laptop", "Apple", "MacBook Pro 14", "C02J9ABCMD6R", "Apple M3 Pro", 18, "1 TB", 14.2],
    ["all_in_one", "Apple", "iMac 24", "C02K8XYZQ6X4", "Apple M3", 16, "512 GB", 24],
  ]],
  ["12_french.csv", [
    ["laptop", "Dell", "Latitude 5440", "9KX2P44", "i5-1335U", 16, "512 GB SSD", 14],
    ["server", "HPE", "ProLiant ML350 Gen10", "CZ22310XYZ", "Xeon Silver 4208", 64, "2 TB HDD", null],
  ]],
  ["09_one_column.csv", [
    ["laptop", "Lenovo", "ThinkPad T480s", "PC0ZX1AB", "i5-8350U", 8, "256 GB SSD", 14],
    ["workstation", "HP", "Z4 G4", "MXL0123ABC", "Xeon W-2133", 32, "1 TB NVMe", null],
    ["server", "Dell", "PowerEdge R640", "7HG2X13", "2x Xeon Gold 5218", 192, "8 x 1.2 TB SAS", null],
    ["laptop", "Microsoft", "Surface Pro 9", "012345678901", "i5", 8, "256 GB", 13],
  ]],
];

describe("files the app has never seen", () => {
  it.each(EXPECTED_FILES)("reads %s", async (file, rows) => {
    const { assets } = await extractFile(file);
    expect(assets.map((asset) => Object.values(summarize(asset) ?? {}))).toEqual(rows);
  });

  it("tells computers from other equipment", async () => {
    const { assets } = await extractFile("06_not_only_computers.csv");
    expect(assets.map((asset) => [asset.assetType, asset.isComputer])).toEqual([
      ["laptop", true],
      ["peripheral", false],
      ["monitor", false],
      ["printer", false],
      ["network", false],
      ["phone", false],
      ["tablet", true],
      ["peripheral", false],
      ["peripheral", false],
      ["nas", null],
      ["mini_pc", true],
    ]);
  });

  it("warns about the repeated serial", async () => {
    const { assets } = await extractFile("07_messy_values.csv");
    const duplicates = computeWarnings(assets).map((list) => list.some(({ code }) => code === "duplicate_serial"));
    expect(duplicates).toEqual([true, false, false, true, false, false]);
  });

  it.each(["10_header_only.csv", "11_not_assets.csv"])("finds no assets in %s", async (file) => {
    expect((await extractFile(file)).assets).toEqual([]);
  });
});
