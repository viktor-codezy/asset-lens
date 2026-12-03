import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { apiError, fakeApi, fakeLocation, renderApp } from "@/test/helpers";
import { LoginForm } from "./LoginForm";

async function signIn() {
  await userEvent.type(screen.getByLabelText("Email"), "person@example.test");
  await userEvent.type(screen.getByLabelText("Password"), "a test password");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("LoginForm", () => {
  it("sends the details, then opens the page the person wanted", async () => {
    const location = fakeLocation("/login");
    const api = fakeApi({ "POST /api/auth/login": { body: { email: "person@example.test" } } });
    renderApp(<LoginForm returnPath="/imports/1" />);
    await signIn();
    await waitFor(() => expect(location.replace).toHaveBeenCalledWith("/imports/1"));
    expect(api.sentTo("POST /api/auth/login")).toEqual({ email: "person@example.test", password: "a test password" });
  });

  it("explains a refused sign-in and stays on the page", async () => {
    const location = fakeLocation("/login");
    fakeApi({ "POST /api/auth/login": apiError(401, "The email or password is wrong.") });
    renderApp(<LoginForm returnPath="/" />);
    await signIn();
    expect((await screen.findByRole("alert")).textContent).toContain("The email or password is wrong.");
    expect(location.assign).not.toHaveBeenCalled();
    expect(location.replace).not.toHaveBeenCalled();
  });

  it("explains that the server cannot be reached", async () => {
    fakeApi({ "POST /api/auth/login": "offline" });
    renderApp(<LoginForm returnPath="/" />);
    await signIn();
    expect((await screen.findByRole("alert")).textContent).toContain("Could not reach the server");
  });

  it("blocks a second click while signing in", async () => {
    fakeApi({ "POST /api/auth/login": "pending" });
    renderApp(<LoginForm returnPath="/" />);
    await signIn();
    expect(screen.getByRole("button", { name: "Signing in…" })).toHaveProperty("disabled", true);
  });
});
