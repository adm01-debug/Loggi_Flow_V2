const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const reqs = [];
  p.on('response', r => { if (/\/auth\/v1\/|functions\/v1\/|rest\/v1\//.test(r.url())) reqs.push(r.status()+' '+r.url().slice(0,110)); });
  await p.goto('http://127.0.0.1:8099/auth', {waitUntil:'networkidle'}).catch(e=>console.log('goto err',e.message));
  await p.waitForTimeout(3000);
  console.log('URL', p.url());
  const prog = await p.evaluate(() => [...document.querySelectorAll('[role="progressbar"]')].map(e => ({
    id: e.id, cls: e.className.toString().slice(0,60), aria: e.getAttribute('aria-label'), lb: e.getAttribute('aria-labelledby'), html: e.outerHTML.slice(0,150)
  })));
  console.log(JSON.stringify(prog, null, 1));
  console.log('h1count', await p.locator('h1').count());
  console.log(reqs.slice(0,10).join('\n'));
  await b.close();
})();
