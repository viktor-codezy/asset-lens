import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { apiError, fakeApi, makeAsset, makeImport, makeSheet, renderApp } from "@/test/helpers";
import { AssetPage } from "./AssetPage";

const GET = "GET /api/imports/import-1";
const PATCH = "PATCH /api/assets/asset-1";
const open = (assetId = "asset-1") => renderApp(<AssetPage importId="import-1" assetId={assetId} />);

describe("AssetPage", () => {
  it("shows the chosen asset and a way back to its import", async () => {
    const sheet = makeSheet({ assets: [makeAsset({ id: "other", model: "OptiPlex 7090" }), makeAsset()] });
    fakeApi({ [GET]: { body: makeImport({ sheets: [sheet] }) } });
    open();
    expect(screen.getByRole("status", { name: "Loading asset" })).toBeTruthy();
    expect(await screen.findByRole("heading", { level: 1, name: "Latitude 5420" })).toBeTruthy();
    expect(screen.queryByText("OptiPlex 7090")).toBeNull();
    expect(screen.getByText("Laptop, Dell")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to assets.csv" }).getAttribute("href")).toBe("/imports/import-1");
  });

  it("finds an asset in a later sheet", async () => {
    const second = makeSheet({ id: "sheet-2", position: 1, assets: [makeAsset({ id: "asset-2", model: "XPS 13" })] });
    fakeApi({ [GET]: { body: makeImport({ sheets: [makeSheet(), second] }) } });
    open("asset-2");
    expect(await screen.findByRole("heading", { level: 1, name: "XPS 13" })).toBeTruthy();
  });

  it("shows an edited value after saving", async () => {
    const edited = makeImport({ sheets: [makeSheet({ assets: [makeAsset({ model: "Latitude 7440" })] })] });
    fakeApi({ [GET]: { body: makeImport() }, [PATCH]: { body: edited } });
    open();
    await userEvent.click(await screen.findByRole("button", { name: "Edit values" }));
    await userEvent.clear(screen.getByLabelText("Model"));
    await userEvent.type(screen.getByLabelText("Model"), "Latitude 7440");
    await userEvent.click(screen.getByRole("button", { name: "Save values" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Latitude 7440" })).toBeTruthy();
  });

  it("explains an asset that is not in the import", async () => {
    fakeApi({ [GET]: { body: makeImport() } });
    open("gone");
    expect((await screen.findByRole("alert")).textContent).toContain("not in this import any more");
    expect(screen.getByRole("link", { name: "Back to assets.csv" })).toBeTruthy();
  });

  it("explains an import that does not exist", async () => {
    fakeApi({ [GET]: apiError(404, "This import does not exist.") });
    open();
    expect((await screen.findByRole("alert")).textContent).toContain("This import does not exist.");
    expect(screen.getByRole("link", { name: "Back to upload" })).toBeTruthy();
  });
});
