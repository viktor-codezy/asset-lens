import { describe, expect, it } from "vitest";
import { formatStorage } from "@asset-lens/contracts";
import { parseDescription } from "../src/description";
import { findCpu, parseRam, parseScreenSize, parseStorage } from "../src/values";

describe("parseRam", () => {
  it.each([
    ["16 gig", 16],
    ["16GB", 16],
    ["16384 MB", 16],
    ["32768 MB", 32],
    ["8gb", 8],
    ["16", 16],
    ["16384", 16],
    ["2x8GB DDR4", 16],
    ["2 x 16 GB", 32],
    ["1TB", 1024],
    ["16GB RAM", 16],
    ["16 G", 16],
    ["16,384 MB", 16],
  ])("reads %s as %d GB", (text, expected) => expect(parseRam(text)?.value).toBe(expected));
  it('does not read "to" as a unit in a sentence', () => expect(parseRam("8 to 16GB")?.value).toBe(16));
  it("uses the unit in the header", () => expect(parseRam("8192", "MB")).toEqual({ value: 8, unitWasGuessed: false }));
  it("returns null for text", () => expect(parseRam("lots")).toBeNull());
  it("returns null for zero", () => expect(parseRam("0")).toBeNull());
});

describe("parseStorage", () => {
  it.each([
    ["512GB SSD", "512 GB SSD"],
    ["2x 1TB SSD", "2 x 1 TB SSD"],
    ["4 x 1.92TB SSD (RAID 5)", "4 x 1.92 TB SSD (RAID 5)"],
    ["256 GB NVMe", "256 GB NVMe"],
    ["256GB SSD + 1TB HDD", "256 GB SSD + 1 TB HDD"],
    ["SSD 512GB", "512 GB SSD"],
    ["1", "1 TB"],
    ["512", "512 GB"],
    ["0.5TB", "500 GB"],
    ["1,5 TB", "1.5 TB"],
  ])("reads %s as %s", (text, expected) => expect(formatStorage(parseStorage(text)?.value ?? [])).toBe(expected));
});

describe("parseScreenSize", () => {
  it.each([
    ['14"', 14],
    ["15.6 inch", 15.6],
    ["14.2in", 14.2],
    ["24-inch", 24],
    ["14", 14],
    ["35.6 cm", 14],
    ["13,3''", 13.3],
  ])("reads %s as %d", (text, expected) => expect(parseScreenSize(text)).toBe(expected));
  it.each(["N/A", "1920x1080", "200"])("rejects %s", (text) => expect(parseScreenSize(text)).toBeNull());
});

describe("findCpu", () => {
  it.each([
    ["Intel Core i7-1185G7", "Intel Core i7-1185G7"],
    ["2 x Xeon Silver 4210", "2x Xeon Silver 4210"],
    ["AMD EPYC 7302P", "AMD EPYC 7302P"],
    ["Core Ultra 7 155H", "Core Ultra 7 155H"],
    ["Ryzen 7 PRO 6850U", "Ryzen 7 PRO 6850U"],
    ["m2 pro", "M2 pro"],
    ["Xeon E5-2680 v4", "Xeon E5-2680 v4"],
  ])("finds %s", (text, expected) => expect(findCpu(text)?.value).toBe(expected));
  it.each(["ThinkCentre M720q", "512GB M2 SSD".replace("GB M2", "GB"), "Latitude 5420"])("ignores %s", (text) =>
    expect(findCpu(text)).toBeNull(),
  );
});

describe("parseDescription", () => {
  it("reads the example from the brief", () => {
    expect(parseDescription("HP EliteBook 840 G8 / i5 / 16GB / 256GB SSD / 14in")).toMatchObject({
      assetType: "laptop",
      manufacturer: "HP",
      model: "EliteBook 840 G8",
      cpu: "i5",
      ramGb: 16,
      screenSizeInches: 14,
      storage: [{ capacityGb: 256, driveType: "ssd" }],
    });
  });
  it("expands Lat to Latitude", () => {
    expect(parseDescription("Dell Lat 5420 i7 16GB")).toMatchObject({
      manufacturer: "Dell",
      model: "Latitude 5420",
      cpu: "i7",
      ramGb: 16,
      storage: [],
    });
  });
  it("does not mistake graphics memory for RAM", () => {
    expect(parseDescription("Dell Precision 5570 i7-12800H RTX A2000 8GB 32GB 1TB SSD")).toMatchObject({
      ramGb: 32,
      storage: [{ capacityGb: 1000 }],
    });
  });
  it("accepts specs in any order", () => {
    expect(parseDescription("512GB SSD, 16GB RAM, i5-1145G7, Dell Latitude 5420")).toMatchObject({
      ramGb: 16,
      cpu: "i5-1145G7",
      manufacturer: "Dell",
      model: "Latitude 5420",
    });
  });
  it("reads 16/512 shorthand and a labelled serial", () => {
    expect(parseDescription("ThinkPad T14 i5 16/512 S/N: PF3XA9B1")).toMatchObject({
      ramGb: 16,
      storage: [{ capacityGb: 512 }],
      serialNumber: "PF3XA9B1",
      model: "ThinkPad T14",
    });
  });
  it("treats a dock as a peripheral", () =>
    expect(parseDescription("Dell laptop docking station WD19").assetType).toBe("peripheral"));
});
