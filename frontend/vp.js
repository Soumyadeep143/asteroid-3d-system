const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader'] });
  const out={};
  for (const [w,h,name] of [[1366,900,'method-1366'],[390,844,'method-390'],[320,568,'method-320']]) {
    const p = await b.newPage();
    await p.setViewport({ width:w, height:h, deviceScaleFactor:1, isMobile:w<800, hasTouch:w<800 });
    await p.goto('http://localhost:3000/#method',{waitUntil:'domcontentloaded'});
    await new Promise(r=>setTimeout(r,7000));
    out[name] = await p.evaluate(()=>{
      const txt = document.body.innerText.replace(/\s+/g,' ');
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        hasProvenance: txt.includes('Data, provenance and freshness'),
        hasEpoch: txt.includes('Element epochs'),
        hasTraining: txt.includes('Training scope and methodology'),
        sha: (txt.match(/SHA-256 ([0-9a-f]{6,})/)||[])[1] || null,
        epochLine: (txt.match(/distinct epochs between[^.]{0,80}/)||[])[0] || null,
        footer: (document.querySelector('.statusbar')||{}).innerText ? document.querySelector('.statusbar').innerText.replace(/\s+/g,' ') : null,
      };
    });
    await p.screenshot({ path: `/downloads/qa/p0/${name}.png` });
    await p.close();
  }
  const p = await b.newPage();
  await p.setViewport({ width:1366, height:900 });
  await p.goto('http://localhost:3000/#classifier',{waitUntil:'domcontentloaded'});
  await new Promise(r=>setTimeout(r,4000));
  const btn = await p.$('.predict-form button[type=submit]');
  if (btn) await btn.click();
  await new Promise(r=>setTimeout(r,9000));
  out.classifier = await p.evaluate(()=>{
    const t=document.body.innerText.replace(/\s+/g,' ');
    return { note: t.includes('not an authoritative determination'), eyebrow: (t.match(/Model prediction[^·]{0,40}/)||[])[0] || null };
  });
  await p.screenshot({ path: '/downloads/qa/p0/classifier-1366.png' });
  await b.close();
  console.log(JSON.stringify(out,null,1));
})();
