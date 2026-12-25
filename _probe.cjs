const { chromium } = require('playwright');
const URL_API = 'https://jvfhclubfpxrtrrazrgr.supabase.co';
const KEY = process.env.SERVICE_KEY;
const EMAIL = 'e2e@promobrindes.com.br';
(async () => {
  const r = await fetch(`${URL_API}/auth/v1/admin/generate_link`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'magiclink', email: EMAIL, redirect_to: 'http://127.0.0.1:8099/' }),
  });
  const j = await r.json();
  if (!r.ok) { console.log('generate_link falhou', r.status, JSON.stringify(j).slice(0,300)); process.exit(1); }
  const b = await chromium.launch();
  const ctx = await b.newContext();
  const p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE_ERR:', m.text().slice(0,200)); });
  p.on('pageerror', e => console.log('PAGEERROR:', e.message.slice(0,200)));
  p.on('response', res => { const u = res.url(); if (/auth\/v1\/|validate-login|log-login-attempt/.test(u)) console.log('NET:', res.status(), new URL(u).pathname); });
  await p.goto(j.action_link);
  const chave = 'sb-jvfhclubfpxrtrrazrgr-auth-token';
  let tok = null;
  for (let i = 0; i < 40; i++) {
    const v = await p.evaluate(n => localStorage.getItem(n), chave);
    if (v) { tok = JSON.parse(v); break; }
    await p.waitForTimeout(300);
  }
  if (!tok) { console.log('SEM TOKEN'); await b.close(); process.exit(1); }
  console.log('TOKEN_OK expira_em_seg=', tok.expires_at - Math.floor(Date.now()/1000));
  await p.goto('http://127.0.0.1:8099/auth');
  await p.waitForTimeout(6000);
  console.log('URL FINAL:', p.url());
  const txt = await p.locator('body').innerText().catch(()=>'<sem texto>');
  console.log('BODY:', txt.slice(0,160).replace(/\n+/g, ' | '));
  await b.close();
})().catch(e => { console.log('ERRO:', e.message.slice(0,300)); process.exit(1); });
