import { test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao } from "./helpers";
const ROTAS = ["/", "/coletas", "/envios", "/transportadoras", "/despachos", "/cotacao-frete", "/rastreamento", "/custos", "/relatorios", "/configuracoes"];
async function usarTemaClaro(page: any) {
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light" }));
  });
}
for (const rota of ROTAS) {
  test(`p ${rota}`, async ({ page }) => {
    await abrirSessao(page);
    await usarTemaClaro(page);
    await page.goto(rota);
    await page.waitForTimeout(6000);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
    for (const v of r.violations.filter((v) => v.impact === "critical" || v.impact === "serious")) {
      for (let i = 0; i < Math.min(4, v.nodes.length); i++) {
        const n = v.nodes[i];
        console.log("###", rota, v.id, n.failureSummary?.split("\n").filter(Boolean).slice(-1)[0]);
        console.log("HTML", n.html.slice(0, 220));
      }
    }
  });
}
