import { test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao } from "./helpers";
import fs from "node:fs";

const ROTAS = ["/", "/relatorios"];
test.beforeEach(() => { test.setTimeout(180_000); });
for (const rota of ROTAS) {
  test(`detalhe3 ${rota}`, async ({ page }) => {
    await abrirSessao(page);
    await page.addInitScript(() => window.localStorage.setItem("theme", "light"));
    await page.goto(rota);
    await page.locator("#main-content, main").first().waitFor({ state: "visible", timeout: 30_000 });
    await page.waitForTimeout(8000);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const out = violations.filter((v) => ["critical","serious"].includes(String(v.impact)))
      .map((v) => ({ id: v.id, n: v.nodes.length, nodes: v.nodes.map((n) => ({
        target: n.target.join(" "), html: n.html.slice(0, 350), msg: (n.failureSummary ?? "").slice(0, 400) })) }));
    fs.appendFileSync("/tmp/axeDetail3.json", JSON.stringify({ rota, out }) + "\n");
  });
}
