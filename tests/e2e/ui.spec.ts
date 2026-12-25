import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import JSZip from "jszip";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4173";

test("home page renders 4-column grid at 1080p and supports search by app id", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: /NS <-> PC Save Transfer/i })).toBeVisible();
  await expect(page.getByTestId("game-card")).toHaveCount(4);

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

test("persona 3 reload maps sparse PC records into Switch dense array", async ({ page }) => {
  const enc = new TextEncoder();
  const arrOff = 0x9c2;
  const arrLen = 917888;
  const template = new Uint8Array(arrOff + arrLen + 13);
  template.set(enc.encode("GVAS"), 0);
  template.set(enc.encode("\x1e\x00\x00\x00/Script/xrd777.XRD777SaveGame\0"), 0x571);
  template.set(enc.encode("ByteProperty\0"), 0x9b0);

  const recPat = new Uint8Array([
    0x0d, 0, 0, 0, ...enc.encode("SaveDataArea\0"),
    0x0f, 0, 0, 0, ...enc.encode("UInt32Property\0"),
    0x04, 0, 0, 0,
  ]);
  const makePcSave = (records: Array<[number, number]>) => {
    const body = new Uint8Array(records.length * 49);
    const view = new DataView(body.buffer);
    records.forEach(([id, value], i) => {
      body.set(recPat, i * 49);
      view.setUint32(i * 49 + 40, id, true);
      view.setUint32(i * 49 + 45, value, true);
    });
    const out = new Uint8Array(0x593 + body.length);
    out.set(template.subarray(0, 0x593), 0);
    out.set(body, 0x593);
    return out;
  };

  const zip = new JSZip();
  zip.file("template/SaveData001", template);
  zip.file("template/.nx_save_meta.bin", new Uint8Array(86));
  zip.file("pc/SaveData001", makePcSave([[7, 123456], [9, 999]]));
  zip.file("nodlc/SaveData001", makePcSave([[7, 123456]]));
  const buffer = Buffer.from(await zip.generateAsync({ type: "uint8array" }));

  await page.goto("/");
  await page.getByRole("button", { name: /open-persona-3-reload/i }).click();
  await page.getByRole("button", { name: "PC → Switch" }).click();
  await page.locator(".dropzone-input").setInputFiles({
    name: "p3r-pc.zip",
    mimeType: "application/zip",
    buffer,
  });
  await page.getByRole("button", { name: "Convert" }).click();

  const link = page.getByTestId("convert-result-link");
  await expect(link).toHaveAttribute("download", /persona-3-reload-switch\.zip/);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    link.click(),
  ]);
  const resultZip = await JSZip.loadAsync(await readFile((await download.path()) ?? ""));
  const converted = await resultZip.file("SaveData001")!.async("uint8array");
  const view = new DataView(converted.buffer, converted.byteOffset, converted.byteLength);
  expect(view.getUint32(arrOff + 7 * 4, true)).toBe(123456);
  expect(view.getUint32(arrOff + 9 * 4, true)).toBe(0); // DLC-only ID filtered by nodlc allowlist
  expect(resultZip.file(".nx_save_meta.bin")).not.toBeNull();
});

test("auto-detects Chinese browser locale and applies Chinese copy", async ({ browser }) => {
  const context = await browser.newContext({ locale: "zh-CN", viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  await page.goto(BASE_URL);
  await expect(page.getByRole("heading", { name: /存档转换/ })).toBeVisible();
  await expect(page.getByLabel("game-search")).toHaveAttribute("placeholder", /游戏名/);
  await expect(page.getByTestId("lang-toggle")).toHaveText("EN");
  await expect(page.getByTestId("game-card").first()).toContainText("小丑牌");

  await page.getByRole("button", { name: /open-balatro/i }).click();
  await expect(page.getByRole("button", { name: "开始转换" })).toBeVisible();

  await context.close();
});
