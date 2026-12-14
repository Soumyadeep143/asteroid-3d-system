const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setCacheEnabled(false);
  await p.setViewport({ width:1366, height:1200 });
  const scripts=[];
  p.on('response', r => { if (/main\.[a-z0-9]+\.js/.test(r.url())) scripts.push(r.url().split('/').pop()); });
  await p.goto('http://localhost:3000/index.html?cb='+Date.now()+'#classifier',{waitUntil:'domcontentloaded'});
  await new Promise(r=>setTimeout(r,4000));
  await p.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>/Amor example/i.test(x.textContent)); if(b) b.click(); });
  await new Promise(r=>setTimeout(r,600));
  await p.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>/predict orbit class/i.test(x.textContent)); if(b) b.click(); });
  await new Promise(r=>setTimeout(r,9000));
  const info = await p.evaluate(()=>({
    eyebrow: [...document.querySelectorAll('.report__eyebrow')].map(e=>e.textContent),
    notes: [...document.querySelectorAll('.report__note')].map(e=>e.textContent.slice(0,60)),
    html: document.querySelector('.report__verdict') ? document.querySelector('.report__verdict').innerHTML.slice(0,400) : null,
  }));
  console.log(JSON.stringify({scripts, info}, null, 1));
  await b.close();
})();
