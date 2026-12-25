const { chromium } = require('playwright');
const URL_API = 'https://jvfhclubfpxrtrrazrgr.supabase.co';
const KEY = process.env.SERVICE_KEY, EMAIL = 'e2e@promobrindes.com.br';
const CHAVE = 'sb-jvfhclubfpxrtrrazrgr-auth-token';
(async () => {
  for (let n = 1; n <= 3; n++) {
    const r = await fetch(`${URL_API}/auth/v1/admin/generate_link`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'magiclink', email: EMAIL, redirect_to: 'http://127.0.0.1:8099/' }) });
    const j = await r.json();
    const b = await chromium.launch(); const c = await b.newContext(); const p = await c.newPage();
    const marcos = [];
    p.on('response', res => { const u = res.url(); if (/auth\/v1\/verify|\/token|\/user/.test(u)) marcos.push(`${Date.now()-t}ms ${res.status()} ${new URL(u).pathname}${new URL(u).search ? '?' + new URL(u).search.slice(0,40) : ''}`); });
    const t = Date.now();
    await p.goto(j.action_link);
    let ok = false;
    for (let i = 0; i < 120; i++) { if (await p.evaluate(k => localStorage.getItem(k), CHAVE)) { ok = true; break; } await p.waitForTimeout(200); }
    console.log(`rodada ${n}: total=${Date.now()-t}ms token=${ok}`);
    marcos.slice(0, 12).forEach(m => console.log('   ', m));
    await b.close();
  }
})().catch(e => { console.log('ERRO:', e.message.slice(0,300)); process.exit(1); });
