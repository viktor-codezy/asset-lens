// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "./proxy";

const visit = (path: string, cookie?: string) =>
  proxy(new NextRequest(`http://localhost:3000${path}`, { headers: cookie ? { cookie } : {} })).headers.get("location");

describe("proxy", () => {
  it("sends visitors to sign-in and remembers the page", () => {
    expect(visit("/imports/1")).toBe("http://localhost:3000/login?next=%2Fimports%2F1");
    expect(visit("/")).toBe("http://localhost:3000/login");
  });
  it("lets people with a session through", () => expect(visit("/", "asset_lens_session=anything")).toBeNull());
});
