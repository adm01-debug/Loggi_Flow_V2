import { test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao } from "./helpers";
const ROTAS = ["/", "/envios", "/despachos", "/cotacao-frete", "/rastreamento", "/configuracoes", "/coletas", "/transportadoras", "/custos", "/relatorios"];
for (const rota of ROTAS) {
  test(`p ${rota}`, async ({ page }) => {
    await abrirSessao(page);
    await page.goto(rota, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(6000);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    for (const v of r.violations) {
      for (let i = 0; i < Math.min(4, v.nodes.length); i++) {
        const n = v.nodes[i];
        console.log("###", rota, n.failureSummary?.split("\n").filter(Boolean).slice(-1)[0]);
        const info = await page.evaluate((sel) => {
          const el = document.querySelector(sel) as HTMLElement | null;
          if (!el) return null;
          const out: string[] = [];
          let p: HTMLElement | null = el;
          for (let k = 0; k < 4 && p; k++) {
            const c = getComputedStyle(p);
            out.push(`${p.tagName} "${(p.className||"").toString().slice(0,80)}" bg=${c.backgroundColor} col=${c.color}`);
            p = p.parentElement;
          }
          return { html: el.outerHTML.slice(0, 160), out };
        }, n.target.join(" "));
        console.log(JSON.stringify(info));
      }
    }
  });
}
