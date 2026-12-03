import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { makeAsset, makeImport, makeSheet, renderApp } from "@/test/helpers";
import { ImportReview } from "./ImportReview";

const monitor = makeAsset({
  id: "asset-2",
  sourceRowIndex: 2,
  assetType: "monitor",
  isComputer: false,
  model: "P2422H",
  serialNumber: null,
  warnings: [
    { code: "missing_serial", message: "No serial number" },
    { code: "low_confidence", message: "Please check: model" },
  ],
});
const server = makeAsset({ id: "asset-3", assetType: "server", model: "PowerEdge R740", serialNumber: "AB12CD3" });
const twoSheets = makeImport({
  sheets: [
    makeSheet({
      assets: [makeAsset(), monitor],
      skippedRows: [{ rowIndex: 3, reason: "Total or summary row", text: "TOTAL | 2" }],
    }),
    makeSheet({ id: "sheet-2", name: "Old", position: 1, assets: [server] }),
  ],
});
const models = () =>
  within(screen.getByRole("table"))
    .getAllByRole("rowheader")
    .map((cell) => cell.textContent);
const filter = (label: string) => screen.getByRole("button", { name: new RegExp(`^\\d+\\s*${label}$`) });

describe("ImportReview", () => {
  it("shows every asset, with counts, first warning and rows left out", () => {
    renderApp(<ImportReview result={twoSheets} />);
    expect(screen.getByText("3 assets found in 2 tables")).toBeTruthy();
    expect(models()).toEqual(["Latitude 5420", "P2422H", "PowerEdge R740"]);
    expect(screen.getByText(/No serial number/).textContent).toBe("No serial number +1");
    expect(screen.getByText("1 row left out")).toBeTruthy();
    expect(screen.getByText("(Assets, row 4)")).toBeTruthy();
  });

  it.each([
    ["Computers", ["Latitude 5420", "PowerEdge R740"]],
    ["Not computers", ["P2422H"]],
    ["To check", ["P2422H"]],
    ["All assets", ["Latitude 5420", "P2422H", "PowerEdge R740"]],
  ])("filters by %s", async (label, expected) => {
    renderApp(<ImportReview result={twoSheets} />);
    await userEvent.click(filter(label));
    expect(models()).toEqual(expected);
    expect(filter(label).getAttribute("aria-pressed")).toBe("true");
  });

  it("searches, and says when nothing matches", async () => {
    renderApp(<ImportReview result={twoSheets} />);
    const search = screen.getByRole("searchbox");
    await userEvent.type(search, "ab12 server");
    expect(models()).toEqual(["PowerEdge R740"]);
    await userEvent.type(search, " nothing");
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });

  it("shows one sheet at a time", async () => {
    renderApp(<ImportReview result={twoSheets} />);
    await userEvent.selectOptions(screen.getByLabelText("Sheet"), "Old (1)");
    expect(models()).toEqual(["PowerEdge R740"]);
    await userEvent.selectOptions(screen.getByLabelText("Sheet"), "All sheets");
    expect(models()).toHaveLength(3);
  });

  it("splits long lists into pages", async () => {
    const assets = Array.from({ length: 101 }, (_, index) =>
      makeAsset({ sourceRowIndex: index + 1, model: `M${index}` }),
    );
    renderApp(<ImportReview result={makeImport({ sheets: [makeSheet({ assets })] })} />);
    expect(models()).toHaveLength(100);
    expect(screen.getByRole("button", { name: "Previous" })).toHaveProperty("disabled", true);
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(models()).toEqual(["M100"]);
    expect(screen.getByRole("button", { name: "Next" })).toHaveProperty("disabled", true);
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(models()).toHaveLength(100);
  });

  it.each([
    ["Download CSV", "assets_clean.csv", "text/csv", "Latitude 5420"],
    ["Download JSON", "assets.json", "application/json", '"fileName": "assets.csv"'],
  ])("%s saves a file", async (button, fileName, type, content) => {
    let saved: { name: string; blob: Blob } | undefined;
    let blob = new Blob();
    URL.createObjectURL = vi.fn((value: Blob) => {
      blob = value;
      return "blob:test";
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      saved = { name: this.download, blob };
    });
    renderApp(<ImportReview result={makeImport()} />);
    await userEvent.click(screen.getByRole("button", { name: button }));
    expect(saved?.name).toBe(fileName);
    expect(saved?.blob.type).toBe(type);
    expect(await saved?.blob.text()).toContain(content);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  });

  it("opens an asset from its row or its name, and closes it", async () => {
    renderApp(<ImportReview result={twoSheets} />);
    await userEvent.click(screen.getByText("AB12CD3"));
    expect(screen.getByRole("heading", { name: "PowerEdge R740" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Latitude 5420" }));
    expect(screen.getByRole("heading", { name: "Latitude 5420" })).toBeTruthy();
  });

  it("helps when no assets were found", async () => {
    renderApp(<ImportReview result={makeImport({ sheets: [makeSheet({ assets: [] })] })} />);
    expect(screen.getByRole("button", { name: "Download CSV" })).toHaveProperty("disabled", true);
    await userEvent.click(screen.getByRole("button", { name: "Choose the columns" }));
    expect(screen.getByRole("heading", { name: "What does each column mean?" })).toBeTruthy();
  });

  it("allows downloads but no changes when the result is not saved", async () => {
    renderApp(<ImportReview result={makeImport({ id: null })} />);
    expect(screen.getByText("This result is not saved")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Fix columns" })).toBeNull();
    expect(screen.getByRole("button", { name: "Download CSV" })).toHaveProperty("disabled", false);
    await userEvent.click(screen.getByRole("button", { name: "Latitude 5420" }));
    expect(screen.queryByRole("button", { name: "Edit values" })).toBeNull();
  });
});
