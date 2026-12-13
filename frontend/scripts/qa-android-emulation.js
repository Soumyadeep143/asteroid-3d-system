#!/usr/bin/env node
/*
 * Lower-end Android emulation, NOT a device test.
 *
 * A 360x800 viewport at DPR 2 with the CPU throttled 4x, the same multiplier
 * Lighthouse uses for its mobile profile. It reports frame rate, long tasks and
 * the worst long task while the orrery runs.
 *
 * Read it as emulation only. Two things make it a floor, not a measurement of a
 * phone:
 *  - the WebGL context here is software (SwiftShader), not a mobile GPU, so the
 *    rendering cost is not the device's;
 *  - a container with one CPU and other work running cannot hold a frame
 *    budget, so the number moves with machine load.
 * Report the load average with any figure, or do not report the figure.
 *
 *   QA_URL=http://localhost:3000 npm run qa:android
 */

const fs = require("fs");
const os = require("os");
const puppeteer = require("puppeteer-core");

const URL = process.env.QA_URL || "http://localhost:3000";
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const THROTTLE = Number(process.env.QA_CPU_THROTTLE || 4);
const SETTLE_MS = Number(process.env.QA_SETTLE_MS || 9000);

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 360, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const client = await page.createCDPSession();
  await client.send("Emulation.setCPUThrottlingRate", { rate: THROTTLE });

  await page.evaluateOnNewDocument(() => {
    window.__longTasks = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__longTasks.push(Math.round(entry.duration));
    }).observe({ entryTypes: ["longtask"] });
    window.__frames = [];
    const tick = (t) => {
      window.__frames.push(t);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 45000 });
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

  const result = await page.evaluate(() => {
    const frames = window.__frames || [];
    const span = frames.length > 1 ? (frames[frames.length - 1] - frames[0]) / 1000 : 0;
    const longTasks = window.__longTasks || [];
    return {
      fps: span > 0 ? Number(((frames.length - 1) / span).toFixed(1)) : 0,
      longTasks: longTasks.length,
      longTaskMs: longTasks.reduce((a, b) => a + b, 0),
      worstLongTaskMs: longTasks.length ? Math.max(...longTasks) : 0,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });

  const load = fs.readFileSync("/proc/loadavg", "utf8").trim().split(" ")[0];
  console.log(`emulation only - not a device test (360x800 @2x, CPU x${THROTTLE}, software WebGL)`);
  console.log(`host: ${os.cpus().length} cpu, load average ${load}`);
  console.log(JSON.stringify(result, null, 1));
  await browser.close();
})();
