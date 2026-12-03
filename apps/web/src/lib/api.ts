import type {
  ApiErrorResponse,
  ImportResponse,
  ImportSummary,
  LoginRequest,
  SignedInUser,
  UpdateAssetRequest,
  UpdateMappingRequest,
} from "@asset-lens/contracts";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly details: string[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function send<Result>(path: string, init?: RequestInit): Promise<Result> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch {
    throw new ApiError("Could not reach the server. Check that it is running and try again.", "network");
  }
  if (response.status === 204) return undefined as Result;
  const body: unknown = await response.json().catch(() => null);
  if (response.ok && body !== null) return body as Result;
  if (response.status === 401 && path !== "/auth/login") {
    window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }
  const error = body as Partial<ApiErrorResponse> | null;
  throw new ApiError(
    error?.message ?? "The server did not answer properly. Try again in a moment.",
    error?.code ?? "unknown",
    error?.details ?? [],
  );
}

const jsonRequest = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export function uploadFile(file: File): Promise<ImportResponse> {
  const form = new FormData();
  form.append("file", file);
  return send("/imports", { method: "POST", body: form });
}

export const listImports = () => send<ImportSummary[]>("/imports");
export const getImport = (importId: string) => send<ImportResponse>(`/imports/${importId}`);
export const deleteImport = (importId: string) => send<void>(`/imports/${importId}`, { method: "DELETE" });
export const updateMapping = (importId: string, request: UpdateMappingRequest) =>
  send<ImportResponse>(`/imports/${importId}/mapping`, jsonRequest("PATCH", request));
export const updateAsset = (assetId: string, request: UpdateAssetRequest) =>
  send<ImportResponse>(`/assets/${assetId}`, jsonRequest("PATCH", request));

export const login = (request: LoginRequest) => send<SignedInUser>("/auth/login", jsonRequest("POST", request));
export const logout = () => send<void>("/auth/logout", { method: "POST" });
export const getCurrentUser = () => send<SignedInUser>("/auth/me");
