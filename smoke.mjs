import { chromium, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
mkdirSync(".private", { recursive: true });
const b = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    (process.platform === "win32"
      ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
      : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 850 } });
  const errors = [];
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 400));
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("http://localhost/**", (r) =>
    r.fulfill({
      path:
        "dist/" +
        (new URL(r.request().url()).pathname.slice(1) || "index.html"),
    }),
  );
  await p.goto("http://localhost/");
  await expect(p.locator("canvas")).toBeVisible();
  await p.waitForTimeout(1400);
  await p.screenshot({ path: ".private/view.png" });
  await p.click("#plan");
  await expect(p.locator("#map")).toBeVisible();
  await p.screenshot({ path: ".private/map.png" });
  await p.click("#draw");
  for (const [x, y] of [
    [300, 550],
    [600, 550],
    [550, 310],
    [410, 280],
    [290, 370],
  ])
    await p.mouse.click(x, y);
  await p.click("#finish");
  await expect(p.locator("#edge option")).toHaveCount(5);
  await p.fill("#width", "6");
  await p.selectOption("#use", "Office");
  await p.selectOption("#edge", "1");
  await p.click("#compare");
  await expect(p.locator("dialog")).toBeVisible();
  await p.keyboard.press("Escape");
  await p.click("#reset");
  await p.click("#volume");
  await p.screenshot({ path: ".private/volume.png" });
  await p.click("#options button:last-child");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#plan");
  await p.screenshot({ path: ".private/mobile.png" });
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  expect(errors).toEqual([]);
  console.log("Browser smoke passed");
} finally {
  await b.close();
}
