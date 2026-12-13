#!/usr/bin/env node
/*
 * Orbit-diagram label check.
 *
 * The diagram places three labels around a marker whose position is data. A
 * geometric assertion only covers the pairs you enumerate, so this enumerates
 * all of them: every label against every other label, against the Sun's glow,
 * against the body marker, and against the frame. Run it against a built app:
 *
 *   QA_URL=http://localhost:3000 npm run qa:labels
 */

const puppeteer = require("puppeteer-core");

const URL = process.env.QA_URL || "http://localhost:3000";
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";

// Shapes that stress the placement: a low-e Earth-crosser, a high-e one, a
// near-parabolic one, a distant high-e one, and an inner-belt orbit.
const RECORDS = [
  { id: 37513, note: "Atira, e 0.18" },
  { id: 70239, note: "inner belt, e 0.57" },
  { id: 24895, note: "e 0.97, q 0.08 AU" },
  { id: 46821, note: "a 1058 AU, e 0.98" },
  { id: 51750, note: "e 0.53" },
];

const VIEWPORTS = [
  { width: 1366, height: 900, name: "desktop" },
  { width: 390, height: 844, name: "phone" },
];

function overlaps(a, b) {
  return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
}

function gapToCircle(box, cx, cy) {
  const nx = Math.max(box[0], Math.min(cx, box[2]));
  const ny = Math.max(box[1], Math.min(cy, box[3]));
  return Math.hypot(nx - cx, ny - cy);
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
  });
  const failures = [];
  const checked = [];

  for (const viewport of VIEWPORTS) {
    for (const record of RECORDS) {
      const page = await browser.newPage();
      await page.setViewport({
        width: viewport.width,
        height: viewport.height,
        deviceScaleFactor: 1,
        isMobile: viewport.width < 800,
        hasTouch: viewport.width < 800,
      });
      await page.goto(`${URL}/#orrery?id=${record.id}`, { waitUntil: "domcontentloaded", timeout: 45000 });
      if (viewport.width < 800) {
        await page
          .waitForFunction(() => document.querySelectorAll(".tabs__item").length > 0, { timeout: 20000 })
          .catch(() => {});
        await page.evaluate(() => {
          const tab = [...document.querySelectorAll(".tabs__item")].find((item) => /inspect/i.test(item.textContent));
          if (tab) tab.click();
        });
      }
      await page
        .waitForFunction(() => document.querySelector(".schematic svg text"), { timeout: 20000 })
        .catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 1200));

      const result = await page.evaluate(() => {
        const svgEl = document.querySelector(".schematic svg");
        if (!svgEl) return { missing: true };
        const svg = svgEl.getBoundingClientRect();
        const scaleX = svg.width / 320;
        const scaleY = svg.height / 188;
        const labels = [...svgEl.querySelectorAll("text")].map((node) => {
          const rect = node.getBoundingClientRect();
          return { text: node.textContent.trim(), box: [rect.left, rect.top, rect.right, rect.bottom] };
        });
        const circles = [...svgEl.querySelectorAll("circle")].map((node) => ({
          r: Number(node.getAttribute("r")) * scaleX,
          cx: svg.left + Number(node.getAttribute("cx")) * scaleX,
          cy: svg.top + Number(node.getAttribute("cy")) * scaleY,
        }));
        return {
          labels,
          circles,
          frame: [svg.left, svg.top, svg.right, svg.bottom],
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });

      const tag = `#${record.id} ${record.note} @ ${viewport.width}`;
      if (result.missing) {
        failures.push(`${tag}: no schematic rendered`);
        await page.close();
        continue;
      }

      const { labels, circles, frame, overflow } = result;
      if (labels.length !== 3) failures.push(`${tag}: expected 3 labels, found ${labels.length}`);
      if (overflow > 0) failures.push(`${tag}: document overflows horizontally by ${overflow}px`);

      for (let i = 0; i < labels.length; i += 1) {
        for (let j = i + 1; j < labels.length; j += 1) {
          if (overlaps(labels[i].box, labels[j].box)) {
            failures.push(`${tag}: labels "${labels[i].text}" and "${labels[j].text}" overlap`);
          }
        }
      }

      // The Sun's glow is the largest circle; the body marker is the smallest
      // dot with a halo. Both are drawn circles, so both are measured.
      const sun = circles.reduce((best, c) => (c.r > best.r ? c : best), circles[0]);
      const body = circles.reduce((best, c) => (c.r < best.r ? c : best), circles[circles.length - 1]);
      for (const label of labels) {
        for (const circle of [sun, body]) {
          if (!circle) continue;
          const gap = gapToCircle(label.box, circle.cx, circle.cy);
          if (gap < circle.r * 0.95) {
            failures.push(
              `${tag}: label "${label.text}" sits ${gap.toFixed(1)}px from a ${circle.r.toFixed(1)}px circle`
            );
          }
        }
        const [x1, y1, x2, y2] = label.box;
        if (x1 < frame[0] - 1 || x2 > frame[2] + 1 || y1 < frame[1] - 1 || y2 > frame[3] + 1) {
          failures.push(`${tag}: label "${label.text}" leaves the diagram frame`);
        }
      }

      checked.push(`${tag}: ${labels.map((l) => l.text).join(" | ")}`);
      await page.close();
    }
  }

  await browser.close();
  for (const line of checked) console.log("ok   " + line);
  for (const line of failures) console.log("FAIL " + line);
  console.log(
    failures.length
      ? `\n${failures.length} failure(s) across ${checked.length} diagram(s)`
      : `\nall ${checked.length} diagrams clear: no label overlaps, no label on the Sun or the marker, no overflow`
  );
  process.exit(failures.length ? 1 : 0);
})();
