const { chromium } = require('playwright');
const URL_API = 'https://jvfhclubfpxrtrrazrgr.supabase.co';
const KEY = process.env.SERVICE_KEY;
const EMAIL = 'e2e@promobrindes.com.br';
const CHAVE = 'sb-jvfhclubfpxrtrrazrgr-auth-token';
(async () => {
  let t = Date.now();
  const r = await fetch(`${URL_API}/auth/v1/admin/generate_link`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'magiclink', email: EMAIL, redirect_to: 'http://127.0.0.1:8099/' }) });
  const j = await r.json();
  console.log('generate_link ms:', Date.now() - t);
  const b = await chromium.launch(); t = Date.now();
  console.log('launch browser ms:', Date.now() - t);
  t = Date.now();
  const c1 = await b.newContext(); const p1 = await c1.newPage();
  await p1.goto(j.action_link);
  let bruto = null;
  for (let i = 0; i < 60; i++) { bruto = await p1.evaluate(n => localStorage.getItem(n), CHAVE); if (bruto) break; await p1.waitForTimeout(250); }
  console.log('verify->token ms:', Date.now() - t);
  const valor = JSON.parse(bruto); await c1.close();
  // agora simula abrirSessao completa em contexto novo (pior caso: pagina fria)
  const ctx = await b.newContext();
  await ctx.addInitScript(({ chave, v }) => { window.localStorage.setItem(chave, JSON.stringify(v)); }, { chave: CHAVE, v: valor });
  const p = await ctx.newPage();
  t = Date.now();
  await p.goto('http://127.0.0.1:8099/');
  await p.waitForURL(u => !u.pathname.startsWith('/auth'), { timeout: 60000 });
  console.log('goto+carga+navegacao ms:', Date.now() - t, '->', p.url());
  await b.close();
})().catch(e => { console.log('ERRO:', e.message.slice(0,300)); process.exit(1); });
