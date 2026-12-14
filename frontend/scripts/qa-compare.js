#!/usr/bin/env node
/*
 * Compare-panel check.
 *
 * Two defects lived here and both were only visible by looking: the delta column
 * was clipped at the panel edge, and the epoch row printed three significant
 * figures (2.46e+6) instead of a Julian date. A number that is cut off and a
 * number that is rounded into uselessness are the same class of bug, so this
 * checks every cell in the table rather than the pair that happened to be
 * reported, at the narrowest width the panel has to survive and at a desktop
 * width.
 *
 *   QA_URL=http://localhost:3000 npm run qa:compare
 */
const puppeteer = require("puppeteer-core");
const fs = require("fs");
const path = require("path");

const BASE = process.env.QA_URL || "http://localhost:3000";
const OUT = process.env.QA_OUT || path.join(__dirname, "..", "qa-output", "compare");
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Ids, not row positions: the panel loads a record by id.
const SAME = [0, 1]; // both carry elements at JD 2459200.5
const CROSS = [0, 4]; // 2459200.5 against 2459000.5

const WIDTHS = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1366, 768],
];

async function openCompare(page) {
  await page.goto(`${BASE}/#catalog`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector(".catalog", { timeout: 30000 });
  await wait(1200);
  const clicked = await page.evaluate(() => {
    const button = [...document.querySelectorAll("button")].find((b) => /^Compare$/.test(b.textContent.trim()));
    if (!button) return false;
    button.click();
    return true;
  });
  if (!clicked) throw new Error("no Compare button in the catalogue");
  await page.waitForSelector(".compare", { timeout: 15000 });
  await wait(300);
}

async function setSlots(page, ids) {
  await page.evaluate((values) => {
    const inputs = [...document.querySelectorAll(".compare__slot input")];
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    values.forEach((value, index) => {
      const input = inputs[index];
      if (!input) return;
      setter.call(input, String(value));
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }, ids);
}

// Scrolling the wrapper to its end must bring the delta column fully into view
// while the element column stays pinned. If it does not, the column is not
// merely narrow, it is unreachable.
async function measureDeltaReach(page) {
  return page.evaluate(() => {
    const wrap = document.querySelector(".compare .table-wrap");
    if (!wrap) return null;
    wrap.scrollLeft = wrap.scrollWidth;
    const wrapRect = wrap.getBoundingClientRect();
    const deltas = [...document.querySelectorAll(".compare tbody td.compare__delta")];
    const hidden = deltas
      .filter((cell) => {
        const r = cell.getBoundingClientRect();
        return r.right > wrapRect.right + 1 || r.left < wrapRect.left - 1;
      })
      .map((cell) => cell.textContent.trim());
    const first = document.querySelector(".compare tbody th");
    const fr = first ? first.getBoundingClientRect() : null;
    return {
      deltaCount: deltas.length,
      hidden,
      deltaTexts: deltas.map((cell) => cell.textContent.trim()),
      firstColLeft: fr ? Math.round(fr.left - wrapRect.left) : null,
      // The wrapper has a 1px border, so a pinned cell sits at the content edge,
      // not at the border-box edge. Comparing against 0 would fail on the border.
      wrapBorderLeft: wrap.clientLeft,
    };
  });
}

// A full-page capture at 320px is ten thousand pixels tall, which is useless to
// look at. The panel itself is what the defects were in, so capture that.
async function shotPanel(page, file) {
  const panel = await page.$(".compare");
  if (panel) await panel.screenshot({ path: file }).catch(() => {});
}

const measure = () => {
  const wrap = document.querySelector(".compare .table-wrap");
  const table = wrap ? wrap.querySelector("table") : null;
  const cells = table ? [...table.querySelectorAll("tbody th, tbody td, thead th")] : [];
  const clipped = cells
    .filter((cell) => cell.scrollWidth > cell.clientWidth + 1)
    .map((cell) => ({ text: cell.textContent.trim().slice(0, 40), scrollWidth: cell.scrollWidth, clientWidth: cell.clientWidth }));
  const firstCol = table ? table.querySelector("tbody th") : null;
  const epochRow = table
    ? [...table.querySelectorAll("tbody tr")].find((row) => /Epoch/.test(row.textContent))
    : null;
  return {
    hasTable: Boolean(table),
    cellCount: cells.length,
    clipped,
    wrapScrollWidth: wrap ? wrap.scrollWidth : null,
    wrapClientWidth: wrap ? wrap.clientWidth : null,
    scrollable: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
    firstColSticky: firstCol ? getComputedStyle(firstCol).position : null,
    epochCells: epochRow ? [...epochRow.querySelectorAll("th, td")].map((c) => c.textContent.trim()) : null,
    epochRowText: epochRow ? epochRow.textContent.trim() : null,
    hint: Boolean(document.querySelector(".compare__scrollHint")),
    banner: (() => {
      const el = document.querySelector(".compare .banner--danger");
      return el ? el.textContent.trim() : null;
    })(),
    pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
  };
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
  });
  const failures = [];
  const rows = [];

  for (const [width, height] of WIDTHS) {
    const label = `${width}x${height}`;
    const page = await browser.newPage();
    await page.setViewport({ width, height });
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));

    await openCompare(page);
    await setSlots(page, SAME);
    await wait(2000);
    const same = await page.evaluate(measure);
    await page.screenshot({ path: `${OUT}/${label}-same-epoch.png`, fullPage: true });
    await shotPanel(page, `${OUT}/${label}-same-epoch-panel.png`);
    const reach = await measureDeltaReach(page);
    await shotPanel(page, `${OUT}/${label}-scrolled-panel.png`);

    if (!same.hasTable) failures.push(`${label}: same-epoch comparison rendered no table`);
    if (same.clipped.length) failures.push(`${label}: ${same.clipped.length} clipped cell(s): ${JSON.stringify(same.clipped.slice(0, 3))}`);
    if (same.firstColSticky !== "sticky") failures.push(`${label}: first column is not sticky (${same.firstColSticky})`);
    if (same.pageOverflow) failures.push(`${label}: page scrolls horizontally`);
    if (same.scrollable !== same.hint) failures.push(`${label}: scroll hint ${same.hint ? "shown but table does not scroll" : "missing while the table scrolls"}`);
    if (!reach) failures.push(`${label}: no comparison table to scroll`);
    else {
      if (reach.hidden.length) failures.push(`${label}: delta cells out of view after scrolling (${JSON.stringify(reach.hidden.slice(0, 3))})`);
      if (reach.firstColLeft !== reach.wrapBorderLeft) failures.push(`${label}: element column moved to ${reach.firstColLeft}px after scrolling, expected pinned at ${reach.wrapBorderLeft}px`);
    }
    if (same.epochCells) {
      const [, a, b] = same.epochCells;
      if (a !== "2459200.5" || b !== "2459200.5") failures.push(`${label}: epoch row prints ${a} / ${b}, expected 2459200.5`);
      if (/e[+-]/i.test(same.epochRowText)) failures.push(`${label}: epoch row uses exponent notation (${same.epochRowText})`);
    } else {
      failures.push(`${label}: no epoch row in the comparison`);
    }

    await setSlots(page, CROSS);
    await wait(2000);
    const cross = await page.evaluate(measure);
    await page.screenshot({ path: `${OUT}/${label}-cross-epoch.png`, fullPage: true });
    await shotPanel(page, `${OUT}/${label}-cross-epoch-panel.png`);
    if (!cross.banner) failures.push(`${label}: cross-epoch comparison was not refused`);
    else {
      for (const epoch of ["2459200.5", "2459000.5"]) {
        if (!cross.banner.includes(epoch)) failures.push(`${label}: refusal does not name ${epoch}`);
      }
    }
    if (cross.hasTable) failures.push(`${label}: cross-epoch comparison still rendered a table`);

    if (pageErrors.length) failures.push(`${label}: page errors: ${pageErrors.slice(0, 2).join(" | ")}`);
    rows.push({
      viewport: label,
      same: {
        cells: same.cellCount,
        clipped: same.clipped.length,
        scrollable: same.scrollable,
        wrap: `${same.wrapClientWidth}/${same.wrapScrollWidth}`,
        sticky: same.firstColSticky,
        hint: same.hint,
        deltaReachable: reach ? reach.hidden.length === 0 : null,
        firstColAfterScroll: reach ? reach.firstColLeft : null,
        wrapBorderLeft: reach ? reach.wrapBorderLeft : null,
        deltaSample: reach ? reach.deltaTexts.slice(0, 3) : null,
        epoch: same.epochCells,
      },
      cross: { refused: Boolean(cross.banner), banner: cross.banner },
      pageOverflow: same.pageOverflow || cross.pageOverflow,
    });
    await page.close();
  }

  await browser.close();
  const report = { url: BASE, widths: WIDTHS.map(([w, h]) => `${w}x${h}`), rows, failures };
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (failures.length) {
    console.log("FAIL");
    process.exit(1);
  }
  console.log("PASS");
})();
