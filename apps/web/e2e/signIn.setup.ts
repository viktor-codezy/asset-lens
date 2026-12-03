import { expect, test as setup } from "@playwright/test";
import { email, password } from "./account";

setup("sign in", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Recent imports" })).toBeVisible();
  await page.context().storageState({ path: "test-results/.auth/session.json" });
});
