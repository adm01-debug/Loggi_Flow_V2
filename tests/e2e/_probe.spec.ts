import { test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao } from "./helpers";

for (const rota of ["/", "/configuracoes"]) {
  test(`bg ${rota}`, async ({ page }) => {
    await abrirSessao(page);
    await page.goto(rota, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(6000);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    for (const v of r.violations) {
      for (let i = 0; i < Math.min(2, v.nodes.length); i++) {
        const n = v.nodes[i];
        const info = await page.evaluate((sel) => {
          const el = document.querySelector(sel) as HTMLElement | null;
          if (!el) return null;
          const out: string[] = [];
          let p: HTMLElement | null = el;
          for (let k = 0; k < 8 && p; k++) {
            const c = getComputedStyle(p);
            out.push(`${p.tagName} cls="${(p.className||"").toString().slice(0,120)}" bg=${c.backgroundColor} bgimg=${c.backgroundImage.slice(0,120)} op=${c.opacity} pos=${c.position}`);
            p = p.parentElement;
          }
          return { html: el.outerHTML.slice(0, 400), chain: out };
        }, n.target.join(" "));
        console.log("###", rota, JSON.stringify(n.target.slice(0, 5)));
        console.log(JSON.stringify(info, null, 1));
      }
    }
  });
}
