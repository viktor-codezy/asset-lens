import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const fixture = (name: string) => path.join(__dirname, "../../../fixtures", name);

async function upload(page: Page, file: string | { name: string; mimeType: string; buffer: Buffer }) {
  await page.goto("/");
  await page.getByLabel("Choose a spreadsheet").setInputFiles(file);
}

test("upload, filter, inspect, edit and download", async ({ page }) => {
  await upload(page, fixture("sample_assets_1_recreated.xlsx"));
  await expect(page.getByText("19 assets found in 2 tables")).toBeVisible();
  await expect(page.getByText("1 row left out")).toBeVisible();

  await page.getByLabel("Search assets").fill("R740");
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByRole("button", { name: "PowerEdge R740" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("cell", { name: "4 x 1.92TB SSD (RAID 5)" })).toBeVisible();

  await drawer.getByRole("button", { name: "Edit values" }).click();
  await drawer.getByLabel("RAM in GB").fill("512");
  await drawer.getByRole("button", { name: "Save values" }).click();
  await expect(drawer.getByText("Edited by you")).toBeVisible();

  await drawer.getByRole("link", { name: "Open details page" }).click();
  await expect(page).toHaveURL(/\/imports\/[^/]+\/assets\/[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name: "PowerEdge R740" })).toBeVisible();
  await expect(page.getByText("512 GB", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Back to sample_assets_1_recreated.xlsx" }).click();
  await page.getByRole("button", { name: "PowerEdge R740" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const csv = readFileSync(await (await downloading).path(), "utf8");
  expect(csv).toContain("PowerEdge R740,GTR4X93,2x Xeon Silver 4210,512,4 x 1.92 TB SSD (RAID 5)");
});

test("fix a column and have it remembered", async ({ page }) => {
  const header = `Gizmo${Date.now()}`.replace(/\d/g, (digit) => "abcdefghij"[Number(digit)] ?? "");
  const file = {
    name: "odd.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(`Model,Serial,${header}\nLatitude 5420,7HKQ2M3,Zed\n`),
  };
  await upload(page, file);
  await page.getByRole("button", { name: "Fix columns" }).click();
  await page.getByLabel(`Meaning of ${header}`).selectOption("cpu");
  await page.getByRole("button", { name: "Read again" }).click();
  await expect(page.getByRole("cell", { name: "Zed" })).toBeVisible();

  await upload(page, file);
  await page.getByRole("button", { name: "Fix columns" }).click();
  await expect(page.getByText("Remembered from before")).toBeVisible();
});

test("a broken file gets a clear message", async ({ page }) => {
  await upload(page, {
    name: "broken.xlsx",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("not a workbook"),
  });
  await expect(page.getByText("This file could not be imported")).toBeVisible();
  await expect(page.getByText("This is not a real .xlsx file.", { exact: false }).first()).toBeVisible();
});

test("a file without assets explains what to do", async ({ page }) => {
  await upload(page, { name: "menu.csv", mimeType: "text/csv", buffer: Buffer.from("Week,Lunch\n1,Pizza\n2,Soup\n") });
  await expect(page.getByRole("heading", { name: "No assets were found" })).toBeVisible();
});

test("nothing is wider than a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await upload(page, fixture("sample_assets_2.csv"));
  await expect(page.getByText("16 assets found")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
