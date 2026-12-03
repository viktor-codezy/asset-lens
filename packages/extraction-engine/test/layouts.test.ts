import { describe, expect, it } from "vitest";
import { computeWarnings, extractSheets, reextractTable } from "../src";
import { allAssets, extractRows, summarize } from "./helpers";

describe("unseen layouts", () => {
  it("works without any header", () => {
    const assets = allAssets([
      ["Dell", "Latitude 5420", "7HKQ2M3", "i7-1185G7", "16GB", "512GB SSD"],
      ["HP", "EliteBook 840 G8", "5CG1234XYZ", "i5-1135G7", "8GB", "256GB SSD"],
      ["Lenovo", "ThinkPad T14", "PF3XA9B1", "i5-1245U", "16GB", "256GB NVMe"],
    ]);
    expect(assets).toHaveLength(3);
    expect(summarize(assets[0])).toEqual({
      type: "laptop",
      maker: "Dell",
      model: "Latitude 5420",
      serial: "7HKQ2M3",
      cpu: "i7-1185G7",
      ram: 16,
      storage: "512 GB SSD",
      screen: null,
    });
  });

  it("understands meaningless headers by looking at values", () => {
    const [table] = extractRows([
      ["Col A", "Misc 1", "Misc 2", "Stuff"],
      ["7HKQ2M3", "16GB", "512GB SSD", "Dell Latitude 5420"],
      ["PF3XA9B1", "32GB", "1TB SSD", "Lenovo ThinkPad T14"],
    ]);
    expect(summarize(table?.assets[0])).toMatchObject({
      serial: "7HKQ2M3",
      ram: 16,
      storage: "512 GB SSD",
      model: "Latitude 5420",
    });
  });

  it("copes with misspelt headers", () => {
    const [table] = extractRows([
      ["Manufacturor", "Modle", "Serail Number", "Procesor", "Memmory", "Storge"],
      ["Dell", "Latitude 5420", "7HKQ2M3", "i7", "16GB", "512GB"],
    ]);
    expect(table?.columnMappings.map((mapping) => mapping.targetField)).toEqual([
      "manufacturer",
      "model",
      "serial_number",
      "cpu",
      "ram",
      "storage",
    ]);
  });

  it("reads Vietnamese headers", () => {
    const [asset] = allAssets([
      ["Loại thiết bị", "Hãng sản xuất", "Mẫu máy", "Số seri", "Bộ xử lý", "Bộ nhớ", "Ổ cứng", "Màn hình"],
      ["Máy tính xách tay", "Dell", "Latitude 5420", "7HKQ2M3", "i7-1185G7", "16GB", "512GB SSD", "14 inch"],
    ]);
    expect(summarize(asset)).toEqual({
      type: "laptop",
      maker: "Dell",
      model: "Latitude 5420",
      serial: "7HKQ2M3",
      cpu: "i7-1185G7",
      ram: 16,
      storage: "512 GB SSD",
      screen: 14,
    });
  });

  it("finds a header far down the sheet", () => {
    const filler = Array.from({ length: 12 }, (_, index) => [index % 2 ? "" : `Note ${index}`]);
    expect(allAssets([...filler, ["Make", "Model", "Serial"], ["Dell", "XPS 15", "3XQ9PK3"]])).toHaveLength(1);
  });

  it("merges a header spread over two rows", () => {
    const [asset] = allAssets([
      ["Serial", "Model", "Hardware", "", ""],
      ["", "", "CPU", "RAM", "Disk"],
      ["7HKQ2M3", "Latitude 5420", "i7-1185G7", "16GB", "512GB"],
    ]);
    expect(summarize(asset)).toMatchObject({
      serial: "7HKQ2M3",
      model: "Latitude 5420",
      cpu: "i7-1185G7",
      ram: 16,
      storage: "512 GB",
    });
  });

  it("keeps devices apart when their labels repeat down the sheet", () => {
    const tables = extractRows([
      ["Make", "Dell"],
      ["Model", "Latitude 5420"],
      ["Serial", "7HKQ2M3"],
      ["", ""],
      ["Make", "HP"],
      ["Model", "ProBook 450"],
      ["Serial", "5CD1234ABC"],
    ]);
    expect(tables.map((table) => [table.firstRowIndex, table.assets[0]?.serialNumber])).toEqual([
      [0, "7HKQ2M3"],
      [4, "5CD1234ABC"],
    ]);
  });

  it("uses a name column as the model only when it holds product names", () => {
    const named = (name: string) =>
      allAssets([
        ["Device name", "Serial", "RAM"],
        [name, "7HKQ2M3", "16GB"],
      ])[0];
    expect(named("Dell Latitude 5440")?.model).toBe("Latitude 5440");
    expect(named("SYD-LT-01")).toMatchObject({ model: null, extraFields: { hostname: "SYD-LT-01" } });
  });

  it("reads a sideways table", () => {
    const assets = allAssets([
      ["Make", "Dell", "HP"],
      ["Model", "Latitude 5420", "EliteBook 840"],
      ["Serial Number", "7HKQ2M3", "5CG1234XYZ"],
      ["CPU", "i7-1185G7", "i5-1135G7"],
      ["RAM", "16GB", "8GB"],
    ]);
    expect(assets.map((asset) => asset.serialNumber)).toEqual(["7HKQ2M3", "5CG1234XYZ"]);
    expect(assets[1]).toMatchObject({ manufacturer: "HP", ramGb: 8 });
  });

  it("splits two tables in one sheet and remembers where each began", () => {
    const tables = extractRows([
      ["Make", "Model", "Serial"],
      ["Dell", "Latitude 5420", "7HKQ2M3"],
      ["", "", ""],
      ["Server Name", "Service Tag", "Memory"],
      ["db01", "GTR4X93", "256GB"],
    ]);
    expect(tables.map((table) => table.assets.length)).toEqual([1, 1]);
    expect(tables[1]?.firstRowIndex).toBe(3);
    expect(tables[1]?.assets[0]).toMatchObject({ serialNumber: "GTR4X93", ramGb: 256 });
  });

  it("uses section headings and skips repeated headers", () => {
    const [table] = extractRows([
      ["Make", "Model", "Serial"],
      ["LAPTOPS", "", ""],
      ["Samsung", "Galaxy X9", "ABC12345"],
      ["Make", "Model", "Serial"],
      ["SERVERS", "", ""],
      ["IBM", "x3650", "KQ123456"],
    ]);
    expect(table?.assets.map((asset) => asset.assetType)).toEqual(["laptop", "server"]);
  });

  it("reads a single column of descriptions", () => {
    const assets = allAssets([["Dell Latitude 5420 i7 16GB 512GB SSD"], ["HP ProDesk 400 G7 i5-10500 8GB 256GB"]]);
    expect(assets.map((asset) => asset.model)).toEqual(["Latitude 5420", "ProDesk 400 G7"]);
  });

  it("joins separate SSD and HDD columns", () => {
    const [asset] = allAssets([
      ["Model", "Serial", "SSD (GB)", "HDD (TB)"],
      ["OptiPlex 7090", "9JZL5N2", "256", "2"],
    ]);
    expect(summarize(asset)?.storage).toBe("256 GB SSD + 2 TB HDD");
  });

  it("reads units from headers and bare numbers", () => {
    const [asset] = allAssets([
      ["Model", "Serial", "RAM (MB)", "Disk (GB)"],
      ["OptiPlex 7090", "9JZL5N2", "16384", "512"],
    ]);
    expect(summarize(asset)).toMatchObject({ ram: 16, storage: "512 GB" });
  });

  it("splits a full description typed into the model column", () => {
    const [asset] = allAssets([
      ["Model", "Serial"],
      ["Dell Lat 5420 i7 16GB", "7HKQ2M3"],
    ]);
    expect(summarize(asset)).toMatchObject({ maker: "Dell", model: "Latitude 5420", cpu: "i7", ram: 16 });
  });

  it("keeps unknown columns as extra fields", () => {
    const [asset] = allAssets([
      ["Model", "Serial", "Zqx"],
      ["Latitude 5420", "7HKQ2M3", "blue sticker"],
    ]);
    expect(asset?.extraFields).toEqual({ Zqx: "blue sticker" });
  });

  it("returns no assets for an unrelated sheet", () => {
    expect(
      allAssets([
        ["Week", "Lunch menu"],
        ["1", "Pizza"],
        ["2", "Soup"],
      ]),
    ).toEqual([]);
  });

  it("handles an empty sheet", () => expect(extractSheets([{ name: "Sheet1 (2)", rows: [] }])).toEqual([]));

  it("handles 10,000 rows quickly", () => {
    const rows = Array.from({ length: 10_000 }, (_, index) => [
      `Dell Latitude 5420 / i7 / 16GB / 512GB SSD`,
      `SN${100000 + index}`,
    ]);
    const start = performance.now();
    expect(allAssets([["Description", "Serial"], ...rows])).toHaveLength(10_000);
    expect(performance.now() - start).toBeLessThan(10_000);
  });
});

describe("awkward details", () => {
  it("does not call a disk a hard drive just because the header says HDD", () => {
    const [asset] = allAssets([
      ["Model", "Serial", "HDD Size"],
      ["Latitude 5420", "7HKQ2M3", "476.94 GB"],
    ]);
    expect(asset?.storage[0]?.driveType).toBe("unknown");
  });

  it("reads drives without a unit, and does not turn specs into a model", () => {
    const [asset] = allAssets([
      ["Who", "What", "Tag", "Specs"],
      ["Sarah", "Dell Lat 5420 laptop", "7HKQ2M3", "i7 16 gig 512 ssd"],
    ]);
    expect(summarize(asset)).toMatchObject({
      model: "Latitude 5420",
      serial: "7HKQ2M3",
      cpu: "i7",
      ram: 16,
      storage: "512 GB SSD",
    });
  });

  it("keeps a real asset tag when there is a serial column", () => {
    const [asset] = allAssets([
      ["Tag", "Serial", "Model"],
      ["IT-0001", "7HKQ2M3", "Latitude 5420"],
    ]);
    expect(asset).toMatchObject({ serialNumber: "7HKQ2M3", extraFields: { asset_tag: "IT-0001" } });
  });

  it("guesses bare numbers without headers, with low confidence", () => {
    const assets = allAssets([
      ["1", "Laptop", "Dell", "XPS 13", "ABC1234", "i7-1165G7", "16", "512"],
      ["2", "Server", "HPE", "ProLiant DL380", "CZ1234567", "Xeon Gold 6230", "256", "2000"],
      ["3", "Laptop", "HP", "ProBook 450", "5CD1234567", "i5-1135G7", "8", "256"],
    ]);
    expect(summarize(assets[0])).toMatchObject({ ram: 16, storage: "512 GB" });
    expect(assets[0]?.evidence.find((item) => item.fieldName === "ram")?.confidence).toBeLessThan(0.6);
  });

  it("tidies processor names copied from Windows", () => {
    const [asset] = allAssets([
      ["Model", "Serial", "CPU"],
      ["OptiPlex 7090", "9JZL5N2", "Intel(R) Core(TM) i5-10500 CPU @ 3.10GHz"],
    ]);
    expect(asset?.cpu).toBe("Intel Core i5-10500");
  });
});

describe("mapping corrections", () => {
  const rows = [
    ["Model", "Serial", "Widget"],
    ["Latitude 5420", "7HKQ2M3", "ZZ"],
    ["XPS 15", "3XQ9PK3", "YY"],
  ];

  it("extracts again with the user's mapping", () => {
    const [table] = extractRows(rows);
    if (!table) throw new Error("No table");
    const columnMappings = table.columnMappings.map((mapping) =>
      mapping.columnIndex === 2
        ? { ...mapping, targetField: "cpu" as const, source: "user" as const, confidence: 1 }
        : mapping,
    );
    expect(reextractTable({ ...table, columnMappings }).assets[0]?.cpu).toBe("ZZ");
  });

  it("applies a learned header to the next file", () => {
    const [table] = extractSheets([{ name: "S", rows }], new Map([["widget", "cpu" as const]]));
    expect(table?.columnMappings[2]).toMatchObject({ targetField: "cpu", source: "learned" });
  });
});

describe("warnings and confidence", () => {
  it("spots duplicates despite case and dashes, and missing serials", () => {
    const assets = allAssets([
      ["Make", "Model", "Serial"],
      ["Dell", "Latitude 5420", "ABC-1234"],
      ["Dell", "Latitude 7400", "abc1234"],
      ["HP", "ProBook 450", ""],
    ]);
    expect(computeWarnings(assets).map((warnings) => warnings.map((warning) => warning.code))).toEqual([
      ["duplicate_serial"],
      ["duplicate_serial"],
      ["missing_serial"],
    ]);
  });

  it("flags serials damaged by Excel", () => {
    const [asset] = allAssets([
      ["Model", "Serial"],
      ["Latitude 5420", "1.23E+12"],
    ]);
    expect(asset?.evidence.find((item) => item.fieldName === "serial_number")?.confidence).toBeLessThan(0.5);
  });

  it.each([
    ["a repeated character", { serial: "0000000" }, "suspicious_serial"],
    ["a very short serial", { serial: "A1" }, "suspicious_serial"],
    ["far too little RAM", { ram: "512 MB" }, "unusual_ram"],
    ["far too much RAM", { ram: "9000 GB" }, "unusual_ram"],
    ["an unknown kind of device", { model: "Synology DS920+ NAS" }, "possible_non_computer"],
    ["a value the app is unsure about", { serial: "1.23E+12" }, "low_confidence"],
  ])("warns about %s", (_, changed, code) => {
    const { type, model, serial, ram } = {
      type: "",
      model: "Latitude 5420",
      serial: "7HKQ2M3",
      ram: "16GB",
      ...changed,
    };
    const assets = allAssets([
      ["Type", "Model", "Serial", "RAM"],
      [type, model, serial, ram],
      ["Laptop", "Dell XPS 15", "3XQ9PK3", "16GB"],
      ["Laptop", "HP ProBook 450", "5CD1234ABC", "8GB"],
    ]);
    const [first, second] = computeWarnings(assets);
    expect(first?.map((warning) => warning.code)).toContain(code);
    expect(second).toEqual([]);
  });

  it("records the original cell for every value", () => {
    const [asset] = allAssets([
      ["Make", "Model", "Memory"],
      ["Dell", "Latitude 5420", "16384 MB"],
    ]);
    expect(asset?.evidence.find((item) => item.fieldName === "ram")).toMatchObject({
      sourceColumnIndex: 2,
      sourceText: "16384 MB",
    });
  });
});
