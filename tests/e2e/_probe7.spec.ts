import { test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao } from "./helpers";
async function temaClaro(page: any) {
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light", gamification: { accentColor: "#ea384c" } }));
    const raiz = document.documentElement;
    let g = false;
    new MutationObserver(() => { if (g) return; g = true; try { if (!raiz.classList.contains("light")) { raiz.classList.remove("dark"); raiz.classList.add("light"); } } finally { g = false; } }).observe(raiz, { attributes: true, attributeFilter: ["class"] });
  });
}
for (const rota of ["/", "/coletas", "/envios", "/transportadoras", "/rastreamento", "/configuracoes"]) {
  test("p " + rota, async ({ page }) => {
    await abrirSessao(page);
    await temaClaro(page);
    await page.goto(rota);
    await page.waitForTimeout(6000);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
    const cls = await page.evaluate(() => document.documentElement.className);
    for (const v of r.violations.filter((v) => v.impact === "critical" || v.impact === "serious")) {
      for (let i = 0; i < Math.min(4, v.nodes.length); i++) {
        const n = v.nodes[i];
        console.log("###", rota, cls, v.id, n.failureSummary?.split("\n").filter(Boolean).slice(-1)[0]);
        console.log("HTML", n.html.slice(0, 200));
      }
    }
  });
}
