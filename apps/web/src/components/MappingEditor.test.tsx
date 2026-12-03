import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { apiError, fakeApi, makeAsset, makeImport, makeSheet, renderApp } from "@/test/helpers";
import { MappingEditor } from "./MappingEditor";

const PATCH = "PATCH /api/imports/import-1/mapping";
const readAgain = () => screen.getByRole("button", { name: "Read again" });

describe("MappingEditor", () => {
  it("sends only the changed columns and remembers by default", async () => {
    const api = fakeApi({ [PATCH]: { body: makeImport() } });
    const onClose = vi.fn();
    renderApp(<MappingEditor result={makeImport()} onClose={onClose} />);
    expect(readAgain()).toHaveProperty("disabled", true);
    await userEvent.selectOptions(screen.getByLabelText("Meaning of Mystery"), "RAM");
    await userEvent.click(readAgain());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.sentTo(PATCH)).toEqual({
      sheetId: "sheet-1",
      columns: [{ columnIndex: 1, targetField: "ram" }],
      remember: true,
    });
  });

  it("does not remember when asked not to", async () => {
    const api = fakeApi({ [PATCH]: { body: makeImport() } });
    renderApp(<MappingEditor result={makeImport()} onClose={vi.fn()} />);
    await userEvent.click(screen.getByLabelText("Remember for future files"));
    await userEvent.selectOptions(screen.getByLabelText("Meaning of Mystery"), "RAM");
    await userEvent.click(readAgain());
    await waitFor(() => expect(api.sentTo(PATCH)).toMatchObject({ remember: false }));
  });

  it("drops choices when another sheet is picked", async () => {
    const result = makeImport({ sheets: [makeSheet(), makeSheet({ id: "sheet-2", name: "Old", position: 1 })] });
    const api = fakeApi({ [PATCH]: { body: result } });
    renderApp(<MappingEditor result={result} onClose={vi.fn()} />);
    await userEvent.selectOptions(screen.getByLabelText("Meaning of Mystery"), "RAM");
    await userEvent.selectOptions(screen.getByLabelText("Sheet to fix"), "Old");
    expect(readAgain()).toHaveProperty("disabled", true);
    await userEvent.selectOptions(screen.getByLabelText("Meaning of Mystery"), "Storage");
    await userEvent.click(readAgain());
    await waitFor(() =>
      expect(api.sentTo(PATCH)).toMatchObject({ sheetId: "sheet-2", columns: [{ targetField: "storage" }] }),
    );
  });

  it("shows examples and where each guess came from", () => {
    const sheet = makeSheet({
      rawCells: [["a"], ["one", "x"], ["two", "y"], ["three", "z"], ["four", "w"]],
      columnMappings: [
        { columnIndex: 0, headerText: "Name", targetField: "model", confidence: 1, source: "user" },
        { columnIndex: 1, headerText: "Memory", targetField: "ram", confidence: 0.95, source: "learned" },
        { columnIndex: 2, headerText: null, targetField: "other", confidence: 0.5, source: "heuristic" },
      ],
    });
    renderApp(<MappingEditor result={makeImport({ sheets: [sheet] })} onClose={vi.fn()} />);
    expect(screen.getByText(/one.*two.*three/).textContent).not.toContain("four");
    expect(screen.getByText("Chosen by you")).toBeTruthy();
    expect(screen.getByText("Remembered from before")).toBeTruthy();
    expect(screen.getByText("50% sure")).toBeTruthy();
    expect(screen.getByText("Column C")).toBeTruthy();
    expect(screen.getByText("Empty column")).toBeTruthy();
  });

  it("warns before replacing edits", () => {
    const edited = makeAsset({
      evidence: [
        { fieldName: "ram", sourceColumnIndex: null, sourceText: null, confidence: 1, reason: "Edited by you" },
      ],
    });
    renderApp(<MappingEditor result={makeImport({ sheets: [makeSheet({ assets: [edited] })] })} onClose={vi.fn()} />);
    expect(screen.getByText("Your edits in this sheet will be replaced")).toBeTruthy();
  });

  it("stays open and explains an error", async () => {
    fakeApi({ [PATCH]: apiError(400, "Two columns cannot both be RAM.") });
    const onClose = vi.fn();
    renderApp(<MappingEditor result={makeImport()} onClose={onClose} />);
    await userEvent.selectOptions(screen.getByLabelText("Meaning of Mystery"), "RAM");
    await userEvent.click(readAgain());
    expect((await screen.findByRole("alert")).textContent).toContain("Two columns cannot both be RAM.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes without sending anything", async () => {
    const api = fakeApi({});
    const onClose = vi.fn();
    renderApp(<MappingEditor result={makeImport()} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(api.callsTo(PATCH)).toBe(0);
  });
});
