const puppeteer = require('puppeteer-core');
(async () => {
  const url = process.argv[2] || 'http://localhost:3000';
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage'] });
  const p = await b.newPage();
  await p.setViewport({ width: 360, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const client = await p.createCDPSession();
  await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const longTasks = [];
  await p.evaluateOnNewDocument(() => {
    window.__lt = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] });
    window.__frames = [];
    const tick = (t) => { window.__frames.push(t); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 9000));
  const res = await p.evaluate(() => {
    const f = window.__frames || [];
    const span = f.length > 1 ? (f[f.length-1] - f[0]) / 1000 : 0;
    const fps = span > 0 ? (f.length - 1) / span : 0;
    const lt = window.__lt || [];
    return { fps: +fps.toFixed(1), frames: f.length, longTasks: lt.length, longTaskMs: lt.reduce((a,b)=>a+b,0), worst: Math.max(0,...lt) };
  });
  console.log(JSON.stringify({ url, ...res }));
  await b.close();
})();
