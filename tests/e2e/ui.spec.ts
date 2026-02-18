import { expect, test } from "@playwright/test";
import JSZip from "jszip";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4173";

test("home page renders 4-column grid at 1080p and supports search by app id", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: /Switch/i })).toBeVisible();
  await expect(page.getByTestId("game-card")).toHaveCount(3);

  const columns = await page
    .getByTestId("cards-grid")
    .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length);
  expect(columns).toBe(4);

  await page.screenshot({ path: "artifacts/home-1080p-grid.png", fullPage: true });

  await page.getByLabel("game-search").fill("292030");
  await expect(page.getByTestId("game-card")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /open-the-witcher-3/i })).toBeVisible();

  await page.screenshot({ path: "artifacts/home-1080p-search.png", fullPage: true });
});

test("clicking card expands converter panel in-place", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /open-disco-elysium/i }).click();

  await expect(page.getByTestId("convert-panel")).toBeVisible();
  await expect(page.getByTestId("dropzone")).toBeVisible();

  await page.screenshot({ path: "artifacts/convert-disco-1080p.png", fullPage: true });
});

test("balatro conversion flow works with dropzone file input", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /open-balatro/i }).click();

  const zip = new JSZip();
  zip.file(".lovegame/save.jkr", "switch-save-data");
  zip.file(".lovegame/meta/profile.json", "{\"level\":1}");
  const buffer = Buffer.from(await zip.generateAsync({ type: "uint8array" }));

  await page.locator(".dropzone-input").setInputFiles({
    name: "balatro-switch.zip",
    mimeType: "application/zip",
    buffer,
  });

  await page.getByRole("button", { name: "Convert" }).click();

  const link = page.getByTestId("convert-result-link");
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("download", /balatro-pc\.zip/);

  await page.getByRole("button", { name: "PC → Switch" }).click();
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(link).toHaveAttribute("download", /balatro-switch\.zip/);
});

test("auto-detects Chinese browser locale and applies Chinese copy", async ({ browser }) => {
  const context = await browser.newContext({ locale: "zh-CN", viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  await page.goto(BASE_URL);
  await expect(page.getByRole("heading", { name: /存档转换器/ })).toBeVisible();
  await expect(page.getByLabel("game-search")).toHaveAttribute("placeholder", /游戏名/);
  await expect(page.getByTestId("lang-toggle")).toHaveText("EN");
  await expect(page.getByTestId("game-card").first()).toContainText("小丑牌");

  await page.getByRole("button", { name: /open-balatro/i }).click();
  await expect(page.getByRole("button", { name: "开始转换" })).toBeVisible();

  await context.close();
});
