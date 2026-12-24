const { chromium } = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await p.addInitScript(()=>localStorage.setItem('theme','light'));
  await p.goto('http://127.0.0.1:8099/auth', {waitUntil:'load'});
  await p.waitForTimeout(5000);
  const { violations } = await new AxeBuilder({ page: p }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  for (const v of violations) {
    console.log('###', v.id, v.impact, v.nodes.length);
    for (const n of v.nodes.slice(0,6)) console.log('   TARGET', JSON.stringify(n.target), '|HTML|', (n.html||'').slice(0,220));
    if (v.id==='color-contrast') { for (const n of v.nodes.slice(0,4)) console.log('   MSG', n.failureSummary.slice(0,300)); }
  }
  await b.close();
})();
