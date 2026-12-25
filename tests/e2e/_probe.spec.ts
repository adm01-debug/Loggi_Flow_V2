import { test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao } from "./helpers";

const ROTAS = ["/", "/custos"];

for (const rota of ROTAS) {
  test(`probe ${rota}`, async ({ page }) => {
    await abrirSessao(page);
    await page.goto(rota, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    for (const v of r.violations) {
      for (const n of v.nodes) {
        const info = await page.evaluate((sel) => {
          const el = document.querySelector(sel.replace(/ > /g, " > ")) as HTMLElement | null;
          if (!el) return null;
          const cs = getComputedStyle(el);
          const chain: string[] = [];
          let p: HTMLElement | null = el;
          for (let i = 0; i < 4 && p; i++) {
            const c = getComputedStyle(p);
            chain.push(`${p.tagName}.${(p.className || "").toString().slice(0, 160)} => bg=${c.backgroundColor} color=${c.color} op=${c.opacity}`);
            p = p.parentElement;
          }
          return { html: el.outerHTML.slice(0, 300), color: cs.color, bg: cs.backgroundColor, chain, htmlClass: document.documentElement.className };
        }, n.target.join(" "));
        console.log("###", rota, v.id, JSON.stringify(n.target), n.failureSummary?.split("\n").slice(0, 4).join(" | "));
        console.log(JSON.stringify(info, null, 1));
      }
    }
  });
}
