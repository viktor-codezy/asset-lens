import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const file = path.join(__dirname, "../../../fixtures/sample_assets_1_recreated.xlsx");

// The list of recent imports holds dates and other tests' files, so it gets fixed content.
const recentImports = [
  {
    id: "00000000-0000-7000-8000-000000000001",
    fileName: "head_office.xlsx",
    status: "completed",
    errorMessage: null,
    assetCount: 19,
    createdAt: "2026-12-01T09:30:00.000Z",
  },
  {
    id: "00000000-0000-7000-8000-000000000002",
    fileName: "broken.xlsx",
    status: "failed",
    errorMessage: "This is not a real .xlsx file. It may be renamed, damaged or password protected.",
    assetCount: 0,
    createdAt: "2026-12-01T09:00:00.000Z",
  },
];

async function openHome(page: Page) {
  await page.route("**/api/imports", (route) =>
    route.request().method() === "GET" ? route.fulfill({ json: recentImports }) : route.continue(),
  );
  await page.goto("/");
  await expect(page.getByText("head_office.xlsx")).toBeVisible();
}

async function openReview(page: Page) {
  await openHome(page);
  await page.getByLabel("Choose a spreadsheet").setInputFiles(file);
  await expect(page.getByText("19 assets found in 2 tables")).toBeVisible();
}

async function openPanel(page: Page) {
  await openReview(page);
  await page.getByRole("button", { name: "PowerEdge R740" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

async function expectSameLook(page: Page, name: string, fullPage = true) {
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(0, 0);
  // The default threshold of 0.2 missed a button that changed from green to blue.
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage, maxDiffPixels: 100, threshold: 0.05 });
}

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("sign in", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expectSameLook(page, "sign-in");
  });
});

test("upload", async ({ page }) => {
  await openHome(page);
  await expectSameLook(page, "upload");
});

test("review", async ({ page }) => {
  await openReview(page);
  await expectSameLook(page, "review");
});

test("asset panel", async ({ page }) => {
  await openPanel(page);
  await expectSameLook(page, "asset-panel", false);
});

test("asset details page", async ({ page }) => {
  await openPanel(page);
  await page.getByRole("link", { name: "Open details page" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "PowerEdge R740" })).toBeVisible();
  await expectSameLook(page, "asset-details");
});
