import type { ImportSummary } from "@asset-lens/contracts";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { apiError, fakeApi, renderApp } from "@/test/helpers";
import { ImportHistory } from "./ImportHistory";

const completed: ImportSummary = {
  id: "import-1",
  fileName: "good.csv",
  status: "completed",
  errorMessage: null,
  assetCount: 1,
  createdAt: "2026-12-03T00:00:00.000Z",
};
const failed: ImportSummary = {
  ...completed,
  id: "import-2",
  fileName: "bad.xlsx",
  status: "failed",
  errorMessage: "This is not a real .xlsx file.",
  assetCount: 0,
};
const list = { body: [completed, failed] };

describe("ImportHistory", () => {
  it("links to completed imports and explains failed ones", async () => {
    fakeApi({ "GET /api/imports": list });
    renderApp(<ImportHistory />);
    expect((await screen.findByRole("link", { name: "good.csv" })).getAttribute("href")).toBe("/imports/import-1");
    expect(screen.queryByRole("link", { name: "bad.xlsx" })).toBeNull();
    expect(screen.getByText(/1 asset ·/)).toBeTruthy();
    expect(screen.getByText(/not a real \.xlsx file/)).toBeTruthy();
  });

  it("shows a loading state", () => {
    fakeApi({ "GET /api/imports": "pending" });
    renderApp(<ImportHistory />);
    expect(screen.getByLabelText("Loading recent imports")).toBeTruthy();
  });

  it("says when nothing was uploaded yet", async () => {
    fakeApi({ "GET /api/imports": { body: [] } });
    renderApp(<ImportHistory />);
    expect(await screen.findByText("Files you upload will be listed here.")).toBeTruthy();
  });

  it("says that uploads still work when history is unavailable", async () => {
    fakeApi({ "GET /api/imports": apiError(503, "The database is not available.") });
    renderApp(<ImportHistory />);
    expect(await screen.findByText(/The database is not available\. You can still upload/)).toBeTruthy();
  });

  it("deletes only after a confirmation, then refreshes", async () => {
    const api = fakeApi({ "GET /api/imports": list, "DELETE /api/imports/import-1": { status: 204 } });
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    renderApp(<ImportHistory />);
    const button = await screen.findByRole("button", { name: "Delete good.csv" });
    await userEvent.click(button);
    expect(api.callsTo("DELETE /api/imports/import-1")).toBe(0);
    await userEvent.click(button);
    await waitFor(() => expect(api.callsTo("GET /api/imports")).toBe(2));
    expect(api.callsTo("DELETE /api/imports/import-1")).toBe(1);
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it("explains a failed deletion", async () => {
    fakeApi({ "GET /api/imports": list, "DELETE /api/imports/import-1": apiError(503, "Try later.") });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderApp(<ImportHistory />);
    await userEvent.click(await screen.findByRole("button", { name: "Delete good.csv" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Try later.");
  });
});
