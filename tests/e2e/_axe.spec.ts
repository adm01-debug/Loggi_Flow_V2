import { test } from "@playwright/test";
import fs from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessaoDoSistema } from "./helpers";

const ROTAS = ["/", "/coletas"];

for (const rota of ROTAS) {
  test(`detalhe axe ${rota}`, async ({ page }, testInfo) => {
    await abrirSessaoDoSistema(page);
    await page.goto(`${new URL(page.url()).origin}${rota}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(4000);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const out = { rota, violations: r.violations.map(v => ({
      id: v.id, impact: v.impact, help: v.help,
      nodes: v.nodes.map(n => ({ target: n.target, html: n.html, summary: n.failureSummary }))
    })) };
    fs.writeFileSync(`/tmp/axeDetail-${testInfo.retry}-${rota.replace(/\W/g, "_")}.json`, JSON.stringify(out, null, 1));
  });
}
