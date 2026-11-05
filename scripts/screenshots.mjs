import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
await mkdir("artifacts", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
for (const [name, path, width] of [
  ["home-desktop", "/", 1440],
  ["home-mobile", "/", 375],
  ["student-desktop", "/student", 1440],
  ["admin-desktop", "/admin", 1440],
]) {
  await page.setViewportSize({ width, height: 1000 });
  await page.goto(`http://127.0.0.1:3000${path}`);
  for (
    let y = 0;
    y < (await page.evaluate(() => document.body.scrollHeight));
    y += 700
  ) {
    await page.evaluate((n) => scrollTo(0, n), y);
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(700);
  await page.screenshot({ path: `artifacts/${name}.png`, fullPage: true });
}
await browser.close();
