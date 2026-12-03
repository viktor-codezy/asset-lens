import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, fakeApi, makeImport, renderApp } from "@/test/helpers";
import { useUnsavedImport } from "./Providers";
import { UploadArea } from "./UploadArea";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const csvFile = () => new File(["Model\nLatitude 5420"], "assets.csv", { type: "text/csv" });
const choose = (file: File) => userEvent.upload(screen.getByLabelText("Choose a spreadsheet"), file);
const dropZone = () => {
  const zone = screen.getByText("Drop a spreadsheet here").parentElement;
  if (!zone) throw new Error("No drop zone");
  return zone;
};

function UnsavedName() {
  return <p data-testid="unsaved">{useUnsavedImport().unsavedImport?.fileName ?? "none"}</p>;
}

describe("UploadArea", () => {
  beforeEach(() => router.push.mockReset());

  it("uploads a chosen file and opens its result", async () => {
    fakeApi({ "POST /api/imports": { status: 201, body: makeImport() } });
    renderApp(<UploadArea />);
    await choose(csvFile());
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/imports/import-1"));
  });

  it("uploads a dropped file", async () => {
    fakeApi({ "POST /api/imports": { status: 201, body: makeImport() } });
    renderApp(<UploadArea />);
    const zone = dropZone();
    fireEvent.dragOver(zone);
    expect(screen.getByText("Drop it here")).toBeTruthy();
    fireEvent.drop(zone, { dataTransfer: { files: [csvFile()] } });
    expect(screen.getByText("Drop a spreadsheet here")).toBeTruthy();
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/imports/import-1"));
  });

  it("resets when the file is dragged away, and ignores an empty drop", () => {
    const api = fakeApi({});
    renderApp(<UploadArea />);
    const zone = dropZone();
    fireEvent.dragOver(zone);
    fireEvent.dragLeave(zone);
    expect(screen.getByText("Drop a spreadsheet here")).toBeTruthy();
    fireEvent.drop(zone, { dataTransfer: { files: [] } });
    expect(api.callsTo("POST /api/imports")).toBe(0);
  });

  it("keeps a result the server could not save", async () => {
    fakeApi({ "POST /api/imports": { status: 201, body: makeImport({ id: null }) } });
    renderApp(
      <>
        <UploadArea />
        <UnsavedName />
      </>,
    );
    await choose(csvFile());
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/imports/unsaved"));
    expect(screen.getByTestId("unsaved").textContent).toBe("assets.csv");
  });

  it("rejects a file over 10 MB without sending it", async () => {
    const api = fakeApi({});
    renderApp(<UploadArea />);
    const file = csvFile();
    Object.defineProperty(file, "size", { value: 10 * 1024 * 1024 + 1 });
    await choose(file);
    expect((await screen.findByRole("alert")).textContent).toContain("larger than 10 MB");
    expect(api.callsTo("POST /api/imports")).toBe(0);
  });

  it("explains why a file was refused", async () => {
    fakeApi({ "POST /api/imports": apiError(400, "This is not a real .xlsx file.") });
    renderApp(<UploadArea />);
    await choose(csvFile());
    expect((await screen.findByRole("alert")).textContent).toContain("This is not a real .xlsx file.");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("blocks a second upload while the first is being read", async () => {
    const api = fakeApi({ "POST /api/imports": "pending" });
    renderApp(<UploadArea />);
    await choose(csvFile());
    expect(await screen.findByRole("button", { name: "Reading the file…" })).toHaveProperty("disabled", true);
    await choose(csvFile());
    expect(api.callsTo("POST /api/imports")).toBe(1);
  });

  it("uploads a sample file", async () => {
    fakeApi({
      "GET /samples/sample_assets_2.csv": { body: "sample" },
      "POST /api/imports": { status: 201, body: makeImport({ id: "import-2" }) },
    });
    renderApp(<UploadArea />);
    await userEvent.click(screen.getByRole("button", { name: "sample_assets_2.csv" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/imports/import-2"));
  });
});
