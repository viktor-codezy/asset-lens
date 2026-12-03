import { describe, expect, it, vi } from "vitest";
import { fakeApi, fakeLocation } from "@/test/helpers";
import { deleteImport, getImport, login } from "./api";

describe("API calls", () => {
  it("returns nothing for an empty answer", async () => {
    fakeApi({ "DELETE /api/imports/1": { status: 204 } });
    expect(await deleteImport("1")).toBeUndefined();
  });

  it("gives a clear message when the answer is not JSON", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("<html>Bad gateway</html>", { status: 502 })));
    await expect(getImport("1")).rejects.toThrow("The server did not answer properly");
  });

  it("treats a broken successful answer as an error", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("oops", { status: 200 })));
    await expect(getImport("1")).rejects.toThrow("The server did not answer properly");
  });

  it("does not redirect when the sign-in itself is refused", async () => {
    const location = fakeLocation("/login");
    fakeApi({ "POST /api/auth/login": { status: 401, body: { message: "Wrong" } } });
    await expect(login({ email: "a@example.test", password: "wrong" })).rejects.toThrow("Wrong");
    expect(location.assign).not.toHaveBeenCalled();
  });
});
