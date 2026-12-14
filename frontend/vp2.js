const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width:1366, height:1100 });
  await p.goto('http://localhost:3000/#classifier',{waitUntil:'domcontentloaded'});
  await new Promise(r=>setTimeout(r,4000));
  await p.evaluate(()=>{ const btn=[...document.querySelectorAll('button')].find(x=>/predict orbit class/i.test(x.textContent)); if(btn) btn.click(); });
  await new Promise(r=>setTimeout(r,10000));
  const res = await p.evaluate(()=>{
    const t=document.body.innerText.replace(/\s+/g,' ');
    return { note: t.includes('not an authoritative determination'), eyebrow:(t.match(/Model prediction[^.]{0,60}/)||[])[0]||null, hasResult: t.includes('VOTE SHARE') };
  });
  await p.screenshot({ path: '/downloads/qa/p0/classifier-result-1366.png' });
  console.log(JSON.stringify(res,null,1));
  await b.close();
})();
