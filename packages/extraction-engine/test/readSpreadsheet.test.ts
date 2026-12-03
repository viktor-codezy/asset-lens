import { describe, expect, it } from "vitest";
import { MAX_ROWS, readSpreadsheet } from "../src";

describe("readSpreadsheet", () => {
  it.each([
    [";", "semicolon"],
    ["\t", "tab"],
    [",", "comma"],
  ])("detects %j (%s) separators", async (separator) => {
    const text = [
      ["Make", "Model"],
      ["Dell", "XPS"],
    ]
      .map((row) => row.join(separator))
      .join("\n");
    expect((await readSpreadsheet("a.csv", Buffer.from(text)))[0]?.rows).toEqual([
      ["Make", "Model"],
      ["Dell", "XPS"],
    ]);
  });

  it.each([
    ["UTF-8 with BOM", Buffer.from("﻿Hãng,Mẫu\nDell,XPS")],
    ["UTF-16", Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("Hãng,Mẫu\nDell,XPS", "utf16le")])],
  ])("decodes %s", async (_, content) => {
    expect((await readSpreadsheet("a.csv", content))[0]?.rows[0]).toEqual(["Hãng", "Mẫu"]);
  });

  it("decodes Windows-1252", async () => {
    expect((await readSpreadsheet("a.csv", Buffer.from("Gerät,x", "latin1")))[0]?.rows[0]?.[0]).toBe("Gerät");
  });

  it.each([
    ["empty.csv", Buffer.alloc(0), "empty_file"],
    ["blank.csv", Buffer.from("\n\n,,\n"), "empty_file"],
    ["fake.xlsx", Buffer.from("not a workbook"), "unreadable_file"],
    ["damaged.xlsx", Buffer.from("PK\u0003\u0004 broken archive content here"), "unreadable_file"],
    ["old.xls", Buffer.from("x"), "unsupported_type"],
    ["photo.png", Buffer.from("x"), "unsupported_type"],
    ["tiny.xlsx", Buffer.from("P"), "unreadable_file"],
    ["binary.csv", Buffer.from([65, 0, 66, 0, 0]), "unreadable_file"],
  ])("explains what is wrong with %s", async (name, content, code) => {
    await expect(readSpreadsheet(name, content)).rejects.toMatchObject({ code });
  });

  it("limits the number of rows", async () => {
    await expect(readSpreadsheet("big.csv", Buffer.from("a,b\n".repeat(MAX_ROWS + 1)))).rejects.toMatchObject({
      code: "too_large",
    });
  });
});
