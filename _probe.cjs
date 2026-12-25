const { chromium } = require('playwright');
const URL_API = 'https://jvfhclubfpxrtrrazrgr.supabase.co';
const KEY = process.env.SERVICE_KEY;
const EMAIL = process.env.E2E_EMAIL || 'e2e@loggiflow.com.br';
(async () => {
  const r = await fetch(`${URL_API}/auth/v1/admin/generate_link`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'magiclink', email: EMAIL, redirect_to: 'http://127.0.0.1:8099/' }),
  });
  const j = await r.json();
  if (!r.ok) { console.log('generate_link falhou', r.status, JSON.stringify(j).slice(0,300)); process.exit(1); }
  const link = j.action_link;
  const b = await chromium.launch();
  const ctx = await b.newContext();
  const p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE_ERR:', m.text().slice(0,240)); });
  p.on('response', res => { const u = res.url(); if (/auth\/v1\/|functions\/v1\/(validate-login|log-login-attempt)/.test(u)) console.log('NET:', res.status(), new URL(u).pathname); });
  await p.goto(link);
  const chave = 'sb-jvfhclubfpxrtrrazrgr-auth-token';
  for (let i = 0; i < 30; i++) {
    const v = await p.evaluate(n => localStorage.getItem(n), chave);
    if (v) {
      const parsed = JSON.parse(v);
      console.log('TOKEN_OK expira_em_seg=', parsed.expires_at - Math.floor(Date.now()/1000), 'tem_user=', !!parsed.user?.id);
      break;
    }
    await p.waitForTimeout(300);
  }
  console.log('URL apos verify:', p.url().slice(0, 120));
  // segunda navegacao: injeta e recarrega como o abrirSessao faz
  await p.goto('http://127.0.0.1:8099/');
  await p.waitForTimeout(4000);
  console.log('URL apos goto /:', p.url());
  const txt = await p.locator('body').innerText().catch(()=>'<sem texto>');
  console.log('INICIO_BODY:', txt.slice(0, 200).replace(/\n+/g, ' | '));
  const storage = await p.evaluate(() => Object.keys(localStorage));
  console.log('CHAVES_LOCALSTORAGE:', storage.join(','));
  await b.close();
})().catch(e => { console.log('ERRO:', e.message.slice(0,300)); process.exit(1); });
