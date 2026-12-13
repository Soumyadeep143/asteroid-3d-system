/* Quality pass: every view at every required viewport, horizontal-overflow
   checks, a real classifier run, a real catalogue query, console errors and
   first-paint metrics. Run with the built app served on port 3000. */
const puppeteer = require("puppeteer-core");
const fs = require("fs");

const BASE = "http://localhost:3000";
const OUT = "/downloads/qa";
const VIEWPORTS = [
  { w: 320, h: 568, n: "320x568", shots: true },
  { w: 360, h: 800, n: "360x800", shots: true },
  { w: 375, h: 812, n: "375x812" },
  { w: 390, h: 844, n: "390x844", shots: true },
  { w: 430, h: 932, n: "430x932" },
  { w: 600, h: 960, n: "600x960" },
  { w: 768, h: 1024, n: "768x1024", shots: true },
  { w: 1024, h: 768, n: "1024x768", shots: true },
  { w: 1280, h: 800, n: "1280x800" },
  { w: 1366, h: 768, n: "1366x768", shots: true },
  { w: 1440, h: 900, n: "1440x900" },
  { w: 1920, h: 1080, n: "1920x1080", shots: true },
];
const VIEWS = [
  ["Orrery", "orrery"],
  ["Catalogue", "catalog"],
  ["Classifier", "classifier"],
  ["Method", "method"],
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function openView(page, label, width) {
  if (width <= 1023) {
    const menu = await page.$(".nav__menu");
    if (menu) {
      await menu.click();
      await wait(320);
      await page.evaluate((text) => {
        const item = [...document.querySelectorAll(".menu__item")].find((b) => b.textContent.trim() === text);
        if (item) item.click();
      }, label);
    }
  } else {
    await page.evaluate((text) => {
      const item = [...document.querySelectorAll(".nav__link")].find((b) => b.textContent.trim() === text);
      if (item) item.click();
    }, label);
  }
  await wait(900);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: "new",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
  });
  const report = { shots: [], overflow: [], errors: [], checks: {}, perf: {} };

  for (const vp of VIEWPORTS) {
    const page = await browser.newPage();
    await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1 });
    page.on("console", (msg) => {
      if (msg.type() === "error") report.errors.push(`${vp.n} console: ${msg.text().slice(0, 220)}`);
    });
    page.on("pageerror", (err) => report.errors.push(`${vp.n} pageerror: ${String(err).slice(0, 220)}`));
    await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector(".stage", { timeout: 30000 }).catch(() => {});
    await wait(2200);

    for (const [label, key] of VIEWS) {
      if (key !== "orrery") await openView(page, label, vp.w);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      if (overflow.scrollWidth > overflow.innerWidth + 1) {
        report.overflow.push({ viewport: vp.n, view: key, ...overflow });
      }
      if (vp.shots) {
        const file = `${OUT}/${vp.n}-${key}.png`;
        await page.screenshot({ path: file, fullPage: key !== "orrery" });
        report.shots.push(file);
      }
      if (key === "orrery") {
        report.checks[`${vp.n}-canvas`] = await page.evaluate(() => {
          const canvas = document.querySelector("canvas");
          if (!canvas) return "no canvas";
          return { w: canvas.width, h: canvas.height };
        });
      }
    }
    const tap = await page.evaluate(() => {
      const small = [];
      document.querySelectorAll("button, a, input, select").forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        if (rect.height < 30 && el.tagName === "BUTTON") small.push((el.textContent || "").trim().slice(0, 24));
      });
      return small;
    });
    if (tap.length) report.tapTargets = (report.tapTargets || []).concat({ viewport: vp.n, small: tap.slice(0, 8) });
    await page.close();
  }

  // WebGL unavailable: the console must still be usable, including at 320 wide.
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 320, height: 568 });
    await page.evaluateOnNewDocument(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function patched(type, ...rest) {
        if (String(type).startsWith("webgl")) return null;
        return original.call(this, type, ...rest);
      };
    });
    await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector(".stage", { timeout: 30000 }).catch(() => {});
    await wait(2500);
    report.checks.webglFallback = await page.evaluate(() => ({
      fallbackText: document.querySelector(".scene-fallback")?.textContent?.slice(0, 120) || null,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      catalogUsable: Boolean(document.querySelector(".record-card, .data-table")),
    }));
    await page.screenshot({ path: `${OUT}/320x568-no-webgl.png`, fullPage: true });
    report.shots.push(`${OUT}/320x568-no-webgl.png`);
    await page.close();
  }

  // Interaction pass on a desktop viewport.
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 768 });
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector(".stage", { timeout: 30000 }).catch(() => {});
  await wait(2500);

  // First-paint metrics on the landing view.
  report.perf = await page.evaluate(async () => {
    const nav = performance.getEntriesByType("navigation")[0] || {};
    const lcp = performance.getEntriesByType("largest-contentful-paint").slice(-1)[0];
    const resources = performance.getEntriesByType("resource");
    const js = resources.filter((r) => r.name.endsWith(".js")).reduce((sum, r) => sum + (r.transferSize || 0), 0);
    const css = resources.filter((r) => r.name.endsWith(".css")).reduce((sum, r) => sum + (r.transferSize || 0), 0);
    const fonts = resources.filter((r) => r.name.includes(".woff2")).reduce((sum, r) => sum + (r.transferSize || 0), 0);
    return {
      domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd || 0),
      loadMs: Math.round(nav.loadEventEnd || 0),
      lcpMs: lcp ? Math.round(lcp.startTime) : null,
      jsBytes: js,
      cssBytes: css,
      fontBytes: fonts,
      requests: resources.length,
    };
  });

  // Classifier: type elements, run the model, read the verdict.
  await openView(page, "Classifier", 1366);
  await page.evaluate(() => {
    const set = (id, value) => {
      const input = document.getElementById(id);
      if (!input) return;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    set("cls-a", "1.69");
    set("cls-e", "0.318");
    set("cls-i", "23.0");
  });
  await wait(300);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll("button")].find((b) => /Predict orbit class/.test(b.textContent));
    if (button) button.click();
  });
  try {
    await page.waitForSelector(".report", { timeout: 40000 });
    await wait(600);
    report.checks.classifier = await page.evaluate(() => {
      const reportEl = document.querySelector(".report");
      return {
        verdict: reportEl.querySelector(".report__class")?.textContent,
        confidence: reportEl.querySelector(".gauge__value")?.textContent,
        bars: reportEl.querySelectorAll(".bars li").length,
        hasEvidence: Boolean(reportEl.querySelector(".data-table")),
      };
    });
    await page.screenshot({ path: `${OUT}/1366x768-classifier-result.png`, fullPage: true });
    report.shots.push(`${OUT}/1366x768-classifier-result.png`);
  } catch (error) {
    report.checks.classifier = `failed: ${error.message}`;
  }

  // Catalogue: search narrows the result count.
  await openView(page, "Catalogue", 1366);
  const before = await page.evaluate(() => document.querySelector(".catalog__count strong")?.textContent);
  await page.evaluate(() => {
    const input = document.querySelector('input[type="search"]');
    if (!input) return;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, "apollo");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await wait(1600);
  const after = await page.evaluate(() => document.querySelector(".catalog__count strong")?.textContent);
  report.checks.catalogSearch = { before, after };
  await page.screenshot({ path: `${OUT}/1366x768-catalog-search.png`, fullPage: true });
  report.shots.push(`${OUT}/1366x768-catalog-search.png`);

  await browser.close();
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, shots: report.shots.length }, null, 2));
})();
