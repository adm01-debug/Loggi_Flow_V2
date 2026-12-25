import { test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { abrirSessao } from "./helpers";
test("dump", async ({ page }) => {
  await abrirSessao(page);
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light", gamification: { accentColor: "#ea384c" } }));
  });
  for (const rota of ["/transportadoras", "/custos"]) {
    await page.goto(rota);
    await page.waitForTimeout(9000);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
    for (const v of violations) {
      for (const n of v.nodes) {
        console.log("VIOL", rota, n.target);
        const info = await page.evaluate((sel) => {
          const el = document.querySelector(sel as string) as HTMLElement | null;
          if (!el) return "sumiu";
          const c = getComputedStyle(el);
          let p: any = el.parentElement; let chain = "";
          for (let k = 0; k < 8 && p; k++) { const pc = getComputedStyle(p); chain += ` | <${p.tagName}.${(p.className||"").toString().slice(0,50)} bg=${pc.backgroundColor} opa=${pc.opacity}`; p = p.parentElement; }
          const r = el.getBoundingClientRect();
          return `text="${(el.textContent||"").slice(0,60)}" col=${c.color} opa=${c.opacity} rect=${Math.round(r.width)}x${Math.round(r.height)} at ${Math.round(r.top)}${chain}`;
        }, n.target as string);
        console.log("DET", info);
      }
    }
  }
});
