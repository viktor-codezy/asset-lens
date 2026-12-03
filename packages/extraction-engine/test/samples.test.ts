import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractSheets, readSpreadsheet } from "../src";
import { summarize } from "./helpers";

const fixture = (name: string) => readFileSync(path.join(__dirname, "../../../fixtures", name));
const extractFixture = async (name: string) => extractSheets(await readSpreadsheet(name, fixture(name)));

describe("sample 1: headers on row 4, two sheets", () => {
  it("finds every asset and leaves out titles and totals", async () => {
    const [main, old] = await extractFixture("sample_assets_1_recreated.xlsx");
    expect(main?.headerRowIndex).toBe(3);
    expect(main?.assets).toHaveLength(15);
    expect(main?.skippedRows).toMatchObject([{ reason: "Total or summary row" }]);
    expect(old?.assets).toHaveLength(4);
  });

  it("normalises values", async () => {
    const [main, old] = await extractFixture("sample_assets_1_recreated.xlsx");
    const rows = main?.assets.map(summarize) ?? [];
    expect(rows[0]).toEqual({
      type: "laptop",
      maker: "Dell",
      model: "Latitude 5420",
      serial: "7HKQ2M3",
      cpu: "Intel Core i7-1185G7",
      ram: 16,
      storage: "512 GB SSD",
      screen: 14,
    });
    expect(rows[2]).toMatchObject({
      type: "laptop",
      model: "MacBook Pro 14 (2023)",
      cpu: "Apple M2 Pro",
      screen: 14.2,
      storage: "1 TB",
    });
    expect(rows[3]).toMatchObject({ ram: 8, screen: 14 });
    expect(rows[4]).toMatchObject({ type: "desktop", ram: 32, storage: "1 TB HDD", screen: null });
    expect(rows[7]).toMatchObject({
      type: "server",
      cpu: "2x Xeon Silver 4210",
      ram: 256,
      storage: "4 x 1.92 TB SSD (RAID 5)",
    });
    expect(rows[8]).toMatchObject({ maker: "HPE", storage: "8 x 2.4 TB SAS" });
    expect(rows[12]).toMatchObject({ type: "mini_pc", maker: "Intel", model: "NUC 11 Pro" });
    expect(rows[13]).toMatchObject({ model: "MacBook Air M2", cpu: "Apple M2" });
    expect(rows[14]).toMatchObject({ model: "iMac 24-inch", screen: 24 });
    expect(old?.assets.map(summarize)).toEqual([
      {
        type: "laptop",
        maker: "Dell",
        model: "Latitude 7400",
        serial: "8RTQ3L2",
        cpu: "i5-8365U",
        ram: 8,
        storage: "256 GB",
        screen: 14,
      },
      {
        type: "desktop",
        maker: "Lenovo",
        model: "ThinkCentre M720q",
        serial: "PC0X7Y8Z",
        cpu: "i5-9500T",
        ram: 16,
        storage: "512 GB SSD",
        screen: null,
      },
      {
        type: "workstation",
        maker: "HP",
        model: "Z2 G5 Tower",
        serial: "MXL9876ABC",
        cpu: "Xeon W-1270",
        ram: 64,
        storage: "1 TB",
        screen: null,
      },
      {
        type: "server",
        maker: "Dell",
        model: "PowerEdge T340",
        serial: "2ZK4WD2",
        cpu: "Xeon E-2224",
        ram: 32,
        storage: "2 x 4 TB HDD",
        screen: null,
      },
    ]);
  });
});

describe("sample 2: everything in one description column", () => {
  it("splits descriptions with every separator", async () => {
    const [table] = await extractFixture("sample_assets_2.csv");
    const rows = table?.assets.map(summarize) ?? [];
    expect(rows).toHaveLength(16);
    expect(rows[2]).toEqual({
      type: "laptop",
      maker: "Apple",
      model: "MacBook Pro",
      serial: "C02GJ1ZZMD6T",
      cpu: "M1 Max",
      ram: 64,
      storage: "2 TB",
      screen: 16,
    });
    expect(rows[7]).toMatchObject({ type: "server", model: "PowerEdge R650", ram: 512, storage: "6 x 3.84 TB SSD" });
    expect(rows[8]).toMatchObject({ maker: "HPE", cpu: "2x Xeon Silver 4310", ram: 128, storage: "2 x 960 GB SSD" });
  });

  it("separates equipment that is not a computer, and admits when it is unsure", async () => {
    const [table] = await extractFixture("sample_assets_2.csv");
    const verdict = (type: string) => table?.assets.find((asset) => asset.assetType === type)?.isComputer;
    expect(verdict("monitor")).toBe(false);
    expect(verdict("peripheral")).toBe(false);
    expect(verdict("nas")).toBeNull();
  });
});
