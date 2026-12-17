import { chromium, expect } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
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
  const stats = await p.locator("#stats").innerText();
  await p.click("#inside");
  await expect(p.locator("#floorTitle")).toContainText("Floor 3");
  await p.waitForTimeout(300);
  await p.screenshot({ path: ".private/inside.png" });
  await p.click("#flat");
  await p.screenshot({ path: ".private/plan.png" });
  const exported = p.waitForEvent("download");
  await p.click("#save");
  const saved = JSON.parse(readFileSync(await (await exported).path(), "utf8"));
  expect(saved.interior.levels.length).toBe(22);
  expect(saved.interior.estimates[0].count).toBe(
    saved.interior.levels.reduce((s, f) => s + f.count, 0),
  );
  await p.locator("[data-unit]").first().click();
  await expect(p.locator(".unitSketch")).toBeVisible();
  await p.screenshot({ path: ".private/flat.png" });
  await p.keyboard.press("Escape");
  await p.selectOption("#scheme", "1");
  await p.selectOption("#storey", "1");
  await expect(p.locator("#floorTitle")).toContainText("Parking");
  await p.locator("#scrub").fill("1");
  await expect(p.locator("#floorTitle")).toContainText("Arrival");
  await p.selectOption("#bay", "8");
  await p.fill("#people", "3");
  await p.fill("#carRate", "0.8");
  await p.selectOption("#scheme", "0");
  await p.selectOption("#storey", "2");
  await p.click("#cut");
  await p.click("#back");
  await p.selectOption("#use", "Office");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#inside");
  await p.click("#flat");
  await expect(p.locator("#yields")).toContainText("Workplaces");
  await p.screenshot({ path: ".private/office-mobile.png" });
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await p.click("#back");
  await p.setViewportSize({ width: 1280, height: 850 });
  await p.selectOption("#use", "Condominium");
  await p.click("#compare");
  await expect(p.locator(".portrait img")).toHaveCount(3);
  await p.screenshot({ path: ".private/review.png" });
  for (let j = 0; j < 9; j++) await p.click('[data-priority="' + j + '"]');
  await p.click('[data-priority="1"]');
  await expect(p.locator("#advice")).toContainText("Reference leads");
  await p.pdf({
    path: ".private/review.pdf",
    format: "A4",
    printBackground: true,
  });
  await p.click("#open0");
  await expect(p.locator("#poolState")).toContainText("20 × 6");
  await p.click("#programInfo");
  await expect(p.locator(".roofSketch")).toBeVisible();
  await p.screenshot({ path: ".private/program.png" });
  await p.keyboard.press("Escape");
  await p.click("#living");
  await p.fill("#demand", "100");
  await expect(p.locator("#shortfall")).toContainText("31 more");
  await p.keyboard.press("Escape");
  await p.selectOption("#bearing", "90");
  await p.click("#climateInfo");
  await expect(p.locator("article")).toContainText("144.0 tonnes");
  await p.keyboard.press("Escape");
  await p.uncheck("#pool");
  await p.uncheck("#parking");
  await expect(p.locator("#exposure")).toContainText("0 t pool");
  await p.check("#pool");
  await p.check("#parking");
  await p.selectOption("#heightTarget", "45");
  await expect(p.locator("#options")).toContainText("44.8 m");
  await p.selectOption("#heightTarget", "Infinity");
  for (const finish of ["Sage", "Blue glass", "Original", "Terracotta"]) {
    await p.click('#finishes [title="' + finish + '"]');
    await expect(p.locator("#finishName")).toHaveText(finish);
    expect(await p.locator("#stats").innerText()).toBe(stats);
  }
  await p.click("#sunToggle");
  await expect(p.locator("#shadeResults")).toContainText("68%");
  await p.check("#walk");
  await expect(p.locator("#insight")).toContainText("vs baseline");
  await p.selectOption("#day", "355");
  await p.selectOption("#hour", "10");
  await p.selectOption("#day", "172");
  await p.selectOption("#hour", "13");
  await p.screenshot({ path: ".private/shade.png" });
  await p.click("#roofInfo");
  await p.keyboard.press("Escape");
  await p.uncheck("#solar");
  await expect(p.locator("#roofInfo")).toContainText("0.0 kWp");
  await p.check("#solar");
  await p.click("#street summary");
  await p.fill("#rain", "-20");
  await p.fill("#tank", "6500");
  await p.locator("#tank").blur();
  await expect(p.locator("#rain")).toHaveValue("0");
  await expect(p.locator("#tank")).toHaveValue("5000");
  await p.fill("#tank", "100");
  await p.fill("#rain", "0");
  await expect(p.locator("#rainResult")).toContainText("receive 0.0");
  await p.fill("#rain", "50");
  await p.click("#street summary");
  await p.uncheck("#walk");
  await p.click("#sunToggle");
  await p.click("#local");
  await p.keyboard.press("Escape");
  await p.click("#sources");
  await p.keyboard.press("Escape");
  const download = p.waitForEvent("download");
  await p.click("#save");
  expect((await download).suggestedFilename()).toBe("silom-study.json");
  await p.click("#plan");
  await expect(p.locator("#map")).toBeVisible();
  await p.screenshot({ path: ".private/map.png" });
  await p.click("#draw");
  for (const [x, y] of [
    [410, 410],
    [430, 410],
    [430, 430],
    [410, 430],
  ])
    await p.mouse.click(x, y);
  await p.click("#finish");
  await expect(p.locator("#status")).toHaveText("No usable floor");
  await expect(p.locator("#checks")).not.toContainText("✓");
  await p.click("#compare");
  await expect(p.locator("article")).toContainText("Not assessed");
  await p.keyboard.press("Escape");
  await p.click("#reset");
  await p.click("#draw");
  for (const [x, y] of [
    [300, 300],
    [570, 550],
    [300, 550],
    [570, 300],
  ])
    await p.mouse.click(x, y);
  await p.click("#finish");
  await expect(p.locator("#hint")).toContainText("simple plot");
  await p.click("#draw");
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
  await p.fill("#width", "12");
  await p.check("#transit");
  await expect(p.locator("#limits")).toContainText("30,000");
  await p.uncheck("#transit");
  await expect(p.locator("#limits")).toContainText("10,000");
  await p.fill("#width", "6");
  const corner = p.locator('[data-id="0"]');
  const pt = await corner.boundingBox();
  await p.mouse.move(pt.x + 7, pt.y + 7);
  await p.mouse.down();
  await p.mouse.move(pt.x + 20, pt.y + 15);
  await p.mouse.up();
  await expect(p.locator("#land")).not.toHaveText("4,216 m²");
  await p.click("#undo");
  await expect(p.locator("#land")).toHaveText("4,216 m²");
  await p.click("#volume");
  for (const stage of ["site", "street", "clear", "height", "budget"]) {
    await p.selectOption("#stage", stage);
    await expect(p.locator("#explain")).not.toBeEmpty();
  }
  await expect(p.locator(".budgetLine")).toHaveCount(4);
  await p.locator("#stage").evaluate((e) => (e.closest("aside").scrollTop = 0));
  await p.screenshot({ path: ".private/constraints.png" });
  await p.selectOption("#stage", "height");
  await p.locator("#level").fill("2");
  await expect(p.locator("#sliceInfo")).toContainText("Floor 2");
  await p.screenshot({ path: ".private/volume.png" });
  await p.click("#options button:last-child");
  await p.click("#plan");
  for (const width of [360, 768, 390]) {
    await p.setViewportSize({ width, height: 844 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
    await p.click("#compare");
    await expect(p.locator("dialog")).toBeVisible();
    await p.keyboard.press("Escape");
    await p.evaluate(() => window.scrollTo(0, 0));
  }
  await p.screenshot({ path: ".private/mobile.png" });
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  expect(errors).toEqual([]);
  console.log("Browser smoke passed");
} finally {
  await b.close();
}
