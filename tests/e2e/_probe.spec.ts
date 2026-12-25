import { test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao } from "./helpers";

for (const rota of ["/despachos", "/", "/configuracoes"]) {
  test(`p ${rota}`, async ({ page }) => {
    await abrirSessao(page);
    await page.goto(rota, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(6000);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    for (const v of r.violations) {
      for (let i = 0; i < Math.min(4, v.nodes.length); i++) {
        const n = v.nodes[i];
        console.log("###", rota, n.failureSummary?.split("\n").filter(Boolean).slice(-1)[0]);
        console.log("   ", JSON.stringify(n.target.slice(0, 6)));
        const info = await page.evaluate((sel) => {
          const el = document.querySelector(sel) as HTMLElement | null;
          if (!el) return null;
          const out: string[] = [];
          let p: HTMLElement | null = el;
          for (let k = 0; k < 5 && p; k++) {
            const c = getComputedStyle(p);
            out.push(`${p.tagName} "${(p.className||"").toString().slice(0,90)}" bg=${c.backgroundColor} op=${c.opacity} col=${c.color}`);
            p = p.parentElement;
          }
          return { html: el.outerHTML.slice(0, 200), out };
        }, n.target.join(" "));
        console.log(JSON.stringify(info, null, 0));
      }
    }
  });
}
