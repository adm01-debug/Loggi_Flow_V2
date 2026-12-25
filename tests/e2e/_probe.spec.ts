import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao } from "./helpers";
const rotas = ["/", "/coletas", "/configuracoes", "/cotacao-frete", "/custos", "/despachos", "/envios", "/rastreamento", "/relatorios", "/transportadoras"];
for (const rota of rotas) {
  test("probe " + rota, async ({ page }) => {
    test.setTimeout(150000);
    await page.addInitScript(() => {
      window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light" }));
    });
    await abrirSessao(page);
    await page.goto(rota);
    await expect(page.locator("#main-content, main").first()).toContainText(/\S/, { timeout: 20000 });
    await page.waitForTimeout(3000);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
    const out = violations.filter(v => v.id === "color-contrast").flatMap(v => v.nodes).slice(0, 5).map((n) => ({
      t: n.target.join(" "),
      msg: (n.any[0]?.message ?? "").slice(0, 160),
    }));
    console.log("PROBE " + rota + " " + JSON.stringify(out));
  });
}
