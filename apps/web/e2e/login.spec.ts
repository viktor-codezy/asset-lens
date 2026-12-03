import { expect, test } from "@playwright/test";
import { email, password } from "./account";

test.use({ storageState: { cookies: [], origins: [] } });

test("visitors must sign in, then reach the page they wanted", async ({ page }) => {
  await page.goto("/imports/unsaved");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/imports\/unsaved$/);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("a wrong password gets a clear message", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("nobody@asset-lens.test");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("The email or password is not correct.")).toBeVisible();
});

test("an invalid session leads back to sign-in", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "asset_lens_session", value: "invalid", url: baseURL ?? "http://localhost:3000" }]);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
});
