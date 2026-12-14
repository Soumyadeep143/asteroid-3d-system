const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width:1366, height:1200 });
  await p.setCacheEnabled(false); await p.goto('http://localhost:3000/index.html?cb='+Date.now()+'#classifier',{waitUntil:'domcontentloaded'});
  await new Promise(r=>setTimeout(r,4000));
  await p.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>/Amor example/i.test(x.textContent)); if(b) b.click(); });
  await new Promise(r=>setTimeout(r,800));
  await p.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>/predict orbit class/i.test(x.textContent)); if(b) b.click(); });
  await new Promise(r=>setTimeout(r,10000));
  const res = await p.evaluate(()=>{
    const t=document.body.innerText.replace(/\s+/g,' ');
    return { note: t.includes('not an authoritative determination'),
             eyebrow: (t.match(/Model prediction[^·]{0,10}/)||[])[0] || null,
             report: !!document.querySelector('.report'),
             verdict: (document.querySelector('.report__class')||{}).textContent || null };
  });
  await p.screenshot({ path: '/downloads/qa/p0/classifier-final-1366.png' });
  console.log(JSON.stringify(res,null,1));
  await b.close();
})();
