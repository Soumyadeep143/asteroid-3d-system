/* One command: measure every required viewport against a running URL.
   Usage: npm run qa            (defaults to the production URL)
          QA_URL=http://localhost:3000 npm run qa */
const puppeteer = require("puppeteer-core");
const fs = require("fs");
const path = require("path");

const BASE = process.env.QA_URL || "https://asteroid-orbit-lab.vercel.app";
// The API sleeps when idle. A run that starts against a cold API screenshots the
// loading state at every width and looks like a product defect, so warm it first
// and record how long that took: a cold start should be visible in the report,
// not mistaken for a broken HUD.
const API = process.env.QA_API || "https://asteroid-3d-api.onrender.com";
const OUT = process.env.QA_OUT || path.join(__dirname, "..", "qa-output");
const VIEWPORTS = [
  [320, 568], [360, 800], [375, 812], [390, 844], [430, 932], [600, 960],
  [768, 1024], [1024, 768], [1280, 800], [1366, 768], [1440, 900], [1920, 1080],
];
const VIEWS = [["Orrery", "orrery"], ["Catalogue", "catalog"], ["Classifier", "classifier"], ["Method", "method"]];
const SHOT_AT = new Set(["320x568", "390x844", "768x1024", "1366x768", "1920x1080"]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function openView(page, label, width) {
  if (width <= 1023) {
    await page.click(".nav__menu").catch(() => {});
    await wait(280);
    await page.evaluate((t) => {
      const item = [...document.querySelectorAll(".menu__item")].find((b) => b.textContent.trim() === t);
      if (item) item.click();
    }, label);
  } else {
    await page.evaluate((t) => {
      const item = [...document.querySelectorAll(".nav__link")].find((b) => b.textContent.trim() === t);
      if (item) item.click();
    }, label);
  }
  await wait(500);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
    headless: "new",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
  });
  const report = { url: BASE, ranAt: new Date().toISOString(), viewports: [], hud: [], overflow: [], errors: [], checks: {} };
  const warmStart = Date.now();
  await fetch(`${API}/api/dataset/summary`).then((r) => r.text()).catch(() => null);
  report.apiWarmMs = Date.now() - warmStart;

  for (const [w, h] of VIEWPORTS) {
    const name = `${w}x${h}`;
    let page;
    try {
      page = await browser.newPage();
    await page.setViewport({ width: w, height: h });
    page.on("console", (m) => {
      if (m.type() === "error") report.errors.push(`${name}: ${m.text().slice(0, 200)}`);
    });
    page.on("pageerror", (e) => report.errors.push(`${name} pageerror: ${String(e).slice(0, 200)}`));
    page.on("response", (res) => {
      if (res.status() >= 400) report.errors.push(`${name}: HTTP ${res.status()} ${res.url().slice(0, 160)}`);
    });
    await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector(".stage", { timeout: 30000 }).catch(() => {});
    await wait(1800);
    const layering = await page.evaluate(() => {
      const scene = document.querySelector(".stage__scene");
      const z = (el) => { const v = el ? getComputedStyle(el).zIndex : "auto"; return v === "auto" ? null : Number(v); };
      const sceneZ = z(scene);
      const unsafe = [];
      for (const label of document.querySelectorAll(".scene-label")) {
        const r = label.getBoundingClientRect();
        if (r.width < 2) continue;
        for (const panel of document.querySelectorAll(".hud, .stage__controls, .stage__legend, .stage__hint")) {
          const p = panel.getBoundingClientRect();
          const hit = !(r.right < p.left || r.left > p.right || r.bottom < p.top || r.top > p.bottom);
          if (!hit) continue;
          const panelZ = z(panel);
          if (!(sceneZ !== null && panelZ !== null && panelZ > sceneZ)) unsafe.push({ label: label.textContent.trim().slice(0, 32), panel: panel.className });
        }
      }
      return { sceneZ, unsafe };
    });
    if (layering.unsafe.length) report.overflow.push({ viewport: name, view: "label-over-panel", ...layering });

    // Two overlay panels competing for one rectangle, and content pushed hard
    // against a panel's own padding edge, are both layout defects even though
    // neither shows up as overflow.
    const collisions = await page.evaluate(() => {
      const rect = (el) => el.getBoundingClientRect();
      const hit = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
      const issues = [];
      const hud = document.querySelector(".hud");
      if (hud) {
        const h = rect(hud);
        for (const control of document.querySelectorAll(".stage__controls .segmented, .stage__controls .btn")) {
          const c = rect(control);
          if (c.width < 2) continue;
          if (hit(h, c)) issues.push({ kind: "control-under-panel", control: control.className });
        }
        const style = getComputedStyle(hud);
        const padBottom = parseFloat(style.paddingBottom) || 0;
        const limit = h.bottom - padBottom + 1;
        for (const child of hud.children) {
          const c = rect(child);
          if (c.height < 2) continue;
          if (c.bottom > limit) issues.push({ kind: "content-in-padding", child: child.className, over: +(c.bottom - limit).toFixed(1) });
        }
      }
      return issues;
    });
    if (collisions.length) report.overflow.push({ viewport: name, view: "panel-collision", collisions });

    // A visible scene label must not sit under a panel: the console hides such
    // labels rather than letting a word fragment show past a panel edge.
    const visibleUnderPanel = await page.evaluate(() => {
      const hit = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
      const panels = [...document.querySelectorAll(".hud, .stage__controls, .stage__legend, .stage__hint")].map((el) => el.getBoundingClientRect());
      const bad = [];
      for (const label of document.querySelectorAll(".scene-label")) {
        if (getComputedStyle(label).visibility === "hidden") continue;
        const r = label.getBoundingClientRect();
        if (r.width < 2) continue;
        if (panels.some((p) => hit(r, p))) bad.push(label.textContent.trim().slice(0, 32));
      }
      return bad;
    });
    if (visibleUnderPanel.length) report.overflow.push({ viewport: name, view: "visible-label-under-panel", labels: visibleUnderPanel });

    // Three faults a presence test misses: an item clipped by its own scroll
    // container, an interactive control below the 24x24 minimum, and two
    // controls stacked on top of each other.
    const controls = await page.evaluate(() => {
      const issues = [];
      const rect = (el) => el.getBoundingClientRect();
      for (const box of document.querySelectorAll(".stage__legend, .catalog, .table-wrap, .hud__stats")) {
        const c = rect(box);
        for (const item of box.children) {
          const r = rect(item);
          if (r.width < 1) continue;
          if (r.right > c.right + 1 || r.left < c.left - 1) {
            issues.push({ kind: "clipped-item", container: box.className, item: item.className, left: Math.round(r.left), right: Math.round(r.right), containerRight: Math.round(c.right) });
          }
        }
      }
      const controls = [...document.querySelectorAll("button, a[href], input, select, [role=tab]")].filter((el) => {
        const r = rect(el);
        const style = getComputedStyle(el);
        return r.width > 1 && r.height > 1 && style.visibility !== "hidden" && style.pointerEvents !== "none";
      });
      for (const el of controls) {
        const r = rect(el);
        if (r.height < 24 || r.width < 24) {
          issues.push({ kind: "target-under-24", control: el.tagName + "." + (el.className || ""), w: Math.round(r.width), h: Math.round(r.height) });
        }
      }
      for (let i = 0; i < controls.length; i += 1) {
        for (let j = i + 1; j < controls.length; j += 1) {
          const a = rect(controls[i]);
          const b = rect(controls[j]);
          const overlapW = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const overlapH = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (overlapW > 4 && overlapH > 4) {
            // The dual-thumb range slider stacks two inputs by design: only the
            // thumbs are hit-testable, so an input/input pair inside one
            // .range__track is not a collision.
            const sameTrack = controls[i].tagName === "INPUT" && controls[j].tagName === "INPUT" &&
              controls[i].parentElement === controls[j].parentElement &&
              controls[i].parentElement.classList.contains("range__track");
            if (sameTrack) continue;
            issues.push({ kind: "overlapping-controls", a: controls[i].tagName + "." + (controls[i].className || ""), b: controls[j].tagName + "." + (controls[j].className || ""), overlapW: Math.round(overlapW), overlapH: Math.round(overlapH) });
          }
        }
      }
      return issues;
    });
    if (controls.length) report.overflow.push({ viewport: name, view: "controls", issues: controls.slice(0, 8) });
    report.hud.push({
      viewport: name,
      values: await page.evaluate(() => [...document.querySelectorAll(".hud-stat__value")].map((el) => el.textContent.trim())),
    });
    for (const [label, key] of VIEWS) {
      if (key !== "orrery") await openView(page, label, w);
      const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      if (m.sw > m.iw + 1) report.overflow.push({ viewport: name, view: key, ...m });
      if (SHOT_AT.has(name)) await page.screenshot({ path: `${OUT}/${name}-${key}.png`, fullPage: key !== "orrery" });
    }
    report.viewports.push(name);
    await page.close();
    } catch (error) {
      report.errors.push(`${name}: run aborted (${error.message.slice(0, 120)})`);
      if (page) await page.close().catch(() => {});
    }
  }

  // Interactions at 1366.
  try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 768 });
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector(".stage", { timeout: 30000 }).catch(() => {});
  await wait(2500);
  await openView(page, "Classifier", 1366);
  await page.evaluate(() => {
    const set = (id, value) => {
      const input = document.getElementById(id);
      if (!input) return;
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    set("cls-a", "1.69"); set("cls-e", "0.318"); set("cls-i", "23.0");
  });
  await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => /Predict orbit class/.test(x.textContent));
    if (b) b.click();
  });
  try {
    await page.waitForSelector(".report", { timeout: 45000 });
    await wait(600);
    report.checks.classifier = await page.evaluate(() => ({
      verdict: document.querySelector(".report__class")?.textContent,
      confidence: document.querySelector(".gauge__value")?.textContent,
      bars: document.querySelectorAll(".report .bars li").length,
      evidenceRows: document.querySelectorAll(".report .data-table tbody tr").length,
    }));
    await page.screenshot({ path: `${OUT}/1366x768-classifier-result.png`, fullPage: true });
  } catch (error) {
    report.checks.classifier = `failed: ${error.message}`;
  }
  await openView(page, "Catalogue", 1366);
  const before = await page.evaluate(() => document.querySelector(".catalog__count strong")?.textContent);
  await page.evaluate(() => {
    const input = document.querySelector('input[type="search"]');
    if (!input) return;
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, "apollo");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await wait(1500);
  report.checks.catalogSearch = { before, after: await page.evaluate(() => document.querySelector(".catalog__count strong")?.textContent) };
  await page.close();
  } catch (error) {
    report.errors.push(`interactions: ${error.message.slice(0, 140)}`);
  }

  // WebGL unavailable at the smallest width.
  const fallback = await browser.newPage();
  await fallback.setViewport({ width: 320, height: 568 });
  await fallback.evaluateOnNewDocument(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (String(type).startsWith("webgl")) return null;
      return original.call(this, type, ...rest);
    };
  });
  await fallback.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
  await wait(3000);
  report.checks.webglFallback = await fallback.evaluate(() => ({
    message: Boolean(document.querySelector(".scene-fallback")),
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    catalogUsable: Boolean(document.querySelector(".record-card")),
  }));
  await fallback.screenshot({ path: `${OUT}/320x568-no-webgl.png`, fullPage: true });
  await fallback.close();

  await browser.close();
  const distinct = new Set(report.hud.map((row) => row.values.join("|")));
  report.hudAgreement = distinct.size === 1 ? "all viewports identical" : `MISMATCH: ${[...distinct].join(" vs ")}`;
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ url: report.url, viewports: report.viewports.length, hudAgreement: report.hudAgreement,
    hud: report.hud[0], overflow: report.overflow, errors: report.errors.slice(0, 6), checks: report.checks }, null, 2));
})();
