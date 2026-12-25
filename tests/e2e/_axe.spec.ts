import { test, expect } from "@playwright/test";
import fs from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao } from "./helpers";

const ROTAS: Array<{ rota: string; ancora: string; conteudo: RegExp }> = [
  { rota: "/", ancora: "#main-navigation", conteudo: /operacional|entregas|coletas/i },
  { rota: "/coletas", ancora: "#main-content", conteudo: /coleta/i },
];

for (const t of ROTAS) {
  test(`detalhe axe ${t.rota}`, async ({ page }, testInfo) => {
    await abrirSessao(page);
    await page.evaluate(() => {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
      try { localStorage.setItem("vite-ui-theme", "light"); } catch { /* noop */ }
    });
    await page.goto(t.rota);
    await expect(page.locator(t.ancora)).toBeVisible({ timeout: 20000 });
    await expect(page.locator("#main-content, main").first()).toContainText(t.conteudo, { timeout: 20000 });
    await page.waitForTimeout(2500);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
    const out = { rota: t.rota, violations: r.violations.map(v => ({
      id: v.id, impact: v.impact, help: v.help,
      nodes: v.nodes.map(n => ({ target: n.target, html: n.html, summary: n.failureSummary }))
    })) };
    fs.writeFileSync(`/tmp/axeDetail-${testInfo.retry}-${t.rota.replace(/\W/g, "_") || "home"}.json`, JSON.stringify(out, null, 1));
  });
}
