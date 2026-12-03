import type { AssetResponse, ImportResponse, SheetResponse } from "@asset-lens/contracts";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { vi } from "vitest";
import { Providers } from "@/components/Providers";

export const renderApp = (element: ReactElement) => render(<Providers>{element}</Providers>);

export interface FakeReply {
  status?: number;
  body?: unknown;
}

/** Answers fetch calls by "METHOD path". Unlisted calls fail the test. */
export function fakeApi(replies: Record<string, FakeReply | "offline" | "pending">) {
  const fetchMock = vi.fn((path: string, init?: RequestInit): Promise<Response> => {
    const key = `${init?.method ?? "GET"} ${path}`;
    const reply = replies[key];
    if (reply === undefined) return Promise.reject(new Error(`Unexpected call: ${key}`));
    if (reply === "offline") return Promise.reject(new TypeError("Failed to fetch"));
    if (reply === "pending") return new Promise(() => undefined);
    const { status = 200, body } = reply;
    return Promise.resolve(new Response(status === 204 ? null : JSON.stringify(body), { status }));
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    callsTo: (key: string) =>
      fetchMock.mock.calls.filter(([path, init]) => `${init?.method ?? "GET"} ${path}` === key).length,
    sentTo: (key: string): unknown => {
      const call = fetchMock.mock.calls.find(([path, init]) => `${init?.method ?? "GET"} ${path}` === key);
      return call ? JSON.parse(String(call[1]?.body)) : undefined;
    },
  };
}

export const apiError = (status: number, message: string, details: string[] = []): FakeReply => ({
  status,
  body: { statusCode: status, code: "error", message, details },
});

export function fakeLocation(pathname = "/") {
  const location = { pathname, assign: vi.fn(), replace: vi.fn() };
  vi.stubGlobal("location", location);
  return location;
}

export function makeAsset(changes: Partial<AssetResponse> = {}): AssetResponse {
  return {
    id: "asset-1",
    sourceRowIndex: 1,
    assetType: "laptop",
    isComputer: true,
    manufacturer: "Dell",
    model: "Latitude 5420",
    serialNumber: "7HKQ2M3",
    cpu: "i7-1185G7",
    ramGb: 16,
    screenSizeInches: 14,
    storage: [{ driveQuantity: 1, capacityGb: 512, driveType: "ssd", raidLevel: null }],
    extraFields: {},
    evidence: [],
    warnings: [],
    ...changes,
  };
}

export function makeSheet(changes: Partial<SheetResponse> = {}): SheetResponse {
  return {
    id: "sheet-1",
    name: "Assets",
    position: 0,
    firstRowIndex: 0,
    isTransposed: false,
    headerRowIndex: 0,
    rawCells: [
      ["Model", "Mystery"],
      ["Dell Latitude 5420", "16GB"],
    ],
    columnMappings: [
      { columnIndex: 0, headerText: "Model", targetField: "model", confidence: 0.95, source: "heuristic" },
      { columnIndex: 1, headerText: "Mystery", targetField: "other", confidence: 0.5, source: "heuristic" },
    ],
    skippedRows: [],
    assets: [makeAsset()],
    ...changes,
  };
}

export function makeImport(changes: Partial<ImportResponse> = {}): ImportResponse {
  return {
    id: "import-1",
    fileName: "assets.csv",
    createdAt: "2026-12-03T00:00:00.000Z",
    sheets: [makeSheet()],
    ...changes,
  };
}
