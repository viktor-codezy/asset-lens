import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { apiError, fakeApi, makeAsset, makeImport, makeSheet, renderApp } from "@/test/helpers";
import { AssetDrawer } from "./AssetDrawer";

const PATCH = "PATCH /api/assets/asset-1";
const asset = makeAsset({
  cpu: null,
  extraFields: { assigned_to: "Sarah" },
  warnings: [{ code: "low_confidence", message: "Please check: ram" }],
  evidence: [
    { fieldName: "model", sourceColumnIndex: 0, sourceText: "Dell", confidence: 0.95, reason: 'Read from "Model"' },
    { fieldName: "manufacturer", sourceColumnIndex: 0, sourceText: "Dell", confidence: 0.7, reason: "Recognised" },
    { fieldName: "ram", sourceColumnIndex: 1, sourceText: "16GB", confidence: 0.4, reason: "Guessed" },
  ],
});

function open({ importId = "import-1" as string | null, sheet = makeSheet(), shown = asset } = {}) {
  const onClose = vi.fn();
  renderApp(<AssetDrawer row={{ key: "0-1", asset: shown, sheet }} importId={importId} onClose={onClose} />);
  return { onClose };
}
async function edit(label: string, value: string) {
  await userEvent.click(screen.getByRole("button", { name: "Edit values" }));
  await userEvent.clear(screen.getByLabelText(label));
  if (value) await userEvent.type(screen.getByLabelText(label), value);
  await userEvent.click(screen.getByRole("button", { name: "Save values" }));
}

describe("AssetDrawer", () => {
  it("shows values, reasons, how sure the app is, extras and warnings", () => {
    open();
    expect(screen.getByText("Laptop, Dell")).toBeTruthy();
    expect(screen.getByText('Read from "Model"')).toBeTruthy();
    for (const label of ["Sure", "Likely", "Check"]) expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByText("Not in the file")).toBeTruthy();
    expect(screen.getByText("Sarah")).toBeTruthy();
    expect(screen.getByText("Please check: ram")).toBeTruthy();
  });

  it("marks the original cell of the value under the pointer", async () => {
    open();
    const original = within(screen.getByRole("region", { name: "Original row" }));
    const cell = original.getByText("16GB");
    expect(cell.className).not.toContain("text-white");
    await userEvent.hover(screen.getByText("16 GB"));
    expect(cell.className).toContain("text-white");
    await userEvent.unhover(screen.getByText("16 GB"));
    expect(cell.className).not.toContain("text-white");
  });

  it("links to the details page", () => {
    open();
    expect(screen.getByRole("link", { name: "Open details page" }).getAttribute("href")).toBe(
      "/imports/import-1/assets/asset-1",
    );
  });

  it("says where the data was in the file", () => {
    open({ sheet: makeSheet({ firstRowIndex: 3 }) });
    expect(screen.getByText("Assets, row 5")).toBeTruthy();
  });

  it("names a column for a sideways table", () => {
    open({ sheet: makeSheet({ isTransposed: true }) });
    expect(screen.getByText("Assets, column B")).toBeTruthy();
  });

  it("sends only the changed value", async () => {
    const api = fakeApi({ [PATCH]: { body: makeImport() } });
    open();
    await edit("RAM in GB", "32");
    expect(await screen.findByRole("button", { name: "Edit values" })).toBeTruthy();
    expect(api.sentTo(PATCH)).toEqual({ ramGb: 32 });
  });

  it("sends null for an emptied value", async () => {
    const api = fakeApi({ [PATCH]: { body: makeImport() } });
    open();
    await edit("RAM in GB", "");
    await waitFor(() => expect(api.sentTo(PATCH)).toEqual({ ramGb: null }));
  });

  it("sends nothing when nothing changed", async () => {
    const api = fakeApi({});
    open();
    await userEvent.click(screen.getByRole("button", { name: "Edit values" }));
    await userEvent.click(screen.getByRole("button", { name: "Save values" }));
    expect(screen.getByRole("button", { name: "Edit values" })).toBeTruthy();
    expect(api.callsTo(PATCH)).toBe(0);
  });

  it("lists what is wrong and keeps the form open", async () => {
    fakeApi({ [PATCH]: apiError(400, "Invalid request.", ["RAM is too large", "Model is too long"]) });
    open();
    await edit("RAM in GB", "32");
    expect((await screen.findByRole("alert")).textContent).toContain("RAM is too large. Model is too long");
    expect(screen.getByLabelText("RAM in GB")).toHaveProperty("value", "32");
  });

  it("refuses to edit an asset that was not saved", async () => {
    open({ shown: makeAsset({ id: null }) });
    await edit("CPU", "i9");
    expect((await screen.findByRole("alert")).textContent).toContain("not saved");
  });

  it("cancels an edit, and closes by button or by clicking outside", async () => {
    const { onClose } = open();
    await userEvent.click(screen.getByRole("button", { name: "Edit values" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Edit values" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when the backdrop is clicked, but not the content", async () => {
    const { onClose } = open();
    await userEvent.click(screen.getByText("Sarah"));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("hides editing and the details page when the result is not saved", () => {
    open({ importId: null });
    expect(screen.queryByRole("button", { name: "Edit values" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Open details page" })).toBeNull();
  });
});
