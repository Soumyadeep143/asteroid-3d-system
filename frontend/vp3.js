const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width:1366, height:1200 });
  await p.goto('http://localhost:3000/#classifier',{waitUntil:'domcontentloaded'});
  await new Promise(r=>setTimeout(r,4000));
  const inputs = await p.$$('.predict-form input');
  const vals = ['1.458','0.2229','10.83'];
  for (let i=0;i<inputs.length && i<3;i++){ await inputs[i].click({clickCount:3}); await inputs[i].type(vals[i]); }
  await p.evaluate(()=>{ const btn=[...document.querySelectorAll('button')].find(x=>/predict orbit class/i.test(x.textContent)); if(btn) btn.click(); });
  await new Promise(r=>setTimeout(r,10000));
  const res = await p.evaluate(()=>{
    const t=document.body.innerText.replace(/\s+/g,' ');
    return { note: t.includes('not an authoritative determination'), eyebrow:(t.match(/Model prediction[^.]{0,70}/)||[])[0]||null, verdict:(t.match(/(Amor|Apollo|MBA|Aten|Atira)/)||[])[0]||null };
  });
  await p.screenshot({ path: '/downloads/qa/p0/classifier-result2-1366.png' });
  console.log(JSON.stringify(res,null,1));
  await b.close();
})();
