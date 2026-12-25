import { test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { abrirSessao } from "./helpers";
test.use({ viewport: { width: 390, height: 844 } });
test("dump", async ({ page }) => {
  await abrirSessao(page);
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light", gamification: { accentColor: "#ea384c" } }));
  });
  for (const rota of ["/", "/coletas"]) {
    await page.goto(rota);
    await page.waitForTimeout(9000);
    const { violations } = await new AxeBuilder({ page }).include("main, #main-content").withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
    for (const v of violations) {
      for (const n of v.nodes) {
        console.log("VIOL", rota, v.id, n.target);
        const info = await page.evaluate((sel) => {
          const el = document.querySelector(sel as string) as HTMLElement | null;
          if (!el) return "sumiu";
          const c = getComputedStyle(el);
          let p: any = el.parentElement; let chain = "";
          for (let k = 0; k < 8 && p; k++) { const pc = getComputedStyle(p); chain += ` | <${p.tagName}.${(p.className||"").toString().slice(0,60)} bg=${pc.backgroundColor} opa=${pc.opacity}`; p = p.parentElement; }
          const svg = el.querySelector("svg");
          const sib = Array.from(el.childNodes).map((n: any) => n.nodeType === 3 ? `TEXT:${JSON.stringify(n.textContent)}` : `<${n.nodeName} class="${(n as any).getAttribute?.("class")||""}">`).join(" ");
          return `aria=${el.getAttribute("aria-label")||"none"} title=${el.getAttribute("title")||"none"} children=[${sib}] svg=${svg ? (svg.getAttribute("aria-hidden")||"sem-hidden") : "sem-svg"} visible=${(el as any).checkVisibility ? (el as any).checkVisibility() : "?"} rect=${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)} col=${c.color}`;
        }, n.target as string);
        console.log("DET", info);
      }
    }
  }
});
