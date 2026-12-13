const puppeteer = require("puppeteer-core");
const fs = require("fs");
const BASE = "http://localhost:3000";
const OUT = "/downloads/qa";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"] });
  const out = { checks: {}, overflow: [], errors: [] };
  for (const [w, h, name] of [[375, 812, "375x812"], [320, 568, "320x568"]]) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h });
    page.on("pageerror", (e) => out.errors.push(`${name}: ${String(e).slice(0, 160)}`));
    await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForSelector(".stage", { timeout: 20000 }).catch(() => {});
    await wait(2200);
    for (const [label, key] of [["Orrery", "orrery"], ["Catalogue", "catalog"], ["Classifier", "classifier"], ["Method", "method"]]) {
      if (key !== "orrery") {
        if (w <= 1023) {
          await page.click(".nav__menu").catch(() => {});
          await wait(250);
          await page.evaluate((t) => { const b = [...document.querySelectorAll(".menu__item")].find((x) => x.textContent.trim() === t); if (b) b.click(); }, label);
        } else {
          await page.evaluate((t) => { const b = [...document.querySelectorAll(".nav__link")].find((x) => x.textContent.trim() === t); if (b) b.click(); }, label);
        }
        await wait(800);
      }
      const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      if (m.sw > m.iw + 1) out.overflow.push({ viewport: name, view: key, ...m });
    }
    await page.evaluate(() => { const b = [...document.querySelectorAll(".nav__link, .menu__item")].find((x) => x.textContent.trim() === "Orrery"); if (b) b.click(); });
    await wait(900);
    await page.screenshot({ path: `${OUT}/${name}-orrery.png` });
    await page.close();
  }
  const page = await browser.newPage();
  await page.setViewport({ width: 320, height: 568 });
  await page.evaluateOnNewDocument(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (String(type).startsWith("webgl")) return null;
      return original.call(this, type, ...rest);
    };
  });
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForSelector(".stage", { timeout: 20000 }).catch(() => {});
  await wait(2500);
  out.checks.webglFallback = await page.evaluate(() => ({
    fallbackText: document.querySelector(".scene-fallback")?.textContent?.slice(0, 140) || null,
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    catalogUsable: Boolean(document.querySelector(".record-card, .data-table")),
    tabs: [...document.querySelectorAll(".tabs__item")].map((b) => b.textContent.trim()),
  }));
  await page.screenshot({ path: `${OUT}/320x568-no-webgl.png`, fullPage: true });
  await page.close();
  await browser.close();
  fs.writeFileSync(`${OUT}/report-small.json`, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
})();
