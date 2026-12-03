import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { apiError, fakeApi, makeImport, renderApp } from "@/test/helpers";
import { ImportPage } from "./ImportPage";

describe("ImportPage", () => {
  it("shows a saved import", async () => {
    fakeApi({ "GET /api/imports/import-1": { body: makeImport() } });
    renderApp(<ImportPage importId="import-1" />);
    expect(screen.getByRole("status", { name: "Loading import" })).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "assets.csv" })).toBeTruthy();
  });

  it("explains an import that does not exist", async () => {
    fakeApi({ "GET /api/imports/gone": apiError(404, "This import does not exist.") });
    renderApp(<ImportPage importId="gone" />);
    expect((await screen.findByRole("alert")).textContent).toContain("This import does not exist.");
    expect(screen.getByRole("link", { name: "Back to upload" })).toBeTruthy();
  });

  it("explains an unsaved result lost by reloading the page", () => {
    const api = fakeApi({});
    renderApp(<ImportPage importId="unsaved" />);
    expect(screen.getByRole("alert").textContent).toContain("upload the file again");
    expect(api.callsTo("GET /api/imports/unsaved")).toBe(0);
  });
});
