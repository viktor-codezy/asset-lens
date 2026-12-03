import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, fakeApi, fakeLocation, renderApp } from "@/test/helpers";
import { UserMenu } from "./UserMenu";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));
const user = { body: { email: "person@example.test" } };

describe("UserMenu", () => {
  beforeEach(() => {
    navigation.pathname = "/";
  });

  it("shows who is signed in and signs out", async () => {
    const location = fakeLocation();
    fakeApi({ "GET /api/auth/me": user, "POST /api/auth/logout": { status: 204 } });
    renderApp(<UserMenu />);
    expect(await screen.findByText("person@example.test")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(location.assign).toHaveBeenCalledWith("/login"));
  });

  it("offers another try when signing out fails", async () => {
    const location = fakeLocation();
    fakeApi({ "GET /api/auth/me": user, "POST /api/auth/logout": "offline" });
    renderApp(<UserMenu />);
    await userEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("button", { name: "Try again" })).toBeTruthy();
    expect(location.assign).not.toHaveBeenCalled();
  });

  it("asks for a new sign-in when the session has ended", async () => {
    const location = fakeLocation("/imports/1");
    fakeApi({ "GET /api/auth/me": apiError(401, "Please sign in.") });
    renderApp(<UserMenu />);
    await waitFor(() => expect(location.assign).toHaveBeenCalledWith("/login?next=%2Fimports%2F1"));
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("stays hidden on the sign-in page, without asking the server", () => {
    navigation.pathname = "/login";
    const api = fakeApi({ "GET /api/auth/me": user });
    renderApp(<UserMenu />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(api.callsTo("GET /api/auth/me")).toBe(0);
  });
});
