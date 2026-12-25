import { test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { abrirSessao } from "./helpers";
test.use({ viewport: { width: 390, height: 844 } });
test("dump", async ({ page }) => {
  await abrirSessao(page);
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light", gamification: { accentColor: "#ea384c" } }));
  });
  for (const rota of ["/", "/coletas", "/transportadoras"]) {
    await page.goto(rota);
    await page.waitForTimeout(9000);
    const { violations } = await new AxeBuilder({ page }).include("main, #main-content").withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
    for (const v of violations) {
      for (const n of v.nodes) {
        const info = await page.evaluate((sel) => {
          const el = document.querySelector(sel as string) as HTMLElement | null;
          if (!el) return "sumiu";
          const c = getComputedStyle(el);
          let p: any = el.parentElement, chain = "";
          for (let k = 0; k < 7 && p; k++) { const pc = getComputedStyle(p); chain += ` | <${p.tagName}.${(p.className||"").toString().slice(0,55)} bg=${pc.backgroundColor} opa=${pc.opacity}`; p = p.parentElement; }
          const r = el.getBoundingClientRect();
          const kids = Array.from(el.querySelectorAll("*")).slice(0,6).map((k:any)=>`<${k.nodeName}.${(k.getAttribute?.("class")||"").slice(0,45)} d=${getComputedStyle(k).display}>`).join(" ");
          const txt = (el.innerText||"").trim();
          return `txt=${JSON.stringify(txt)} kids=[${kids}] rect=${Math.round(r.width)}x${Math.round(r.height)} top=${Math.round(r.top)}${chain}`;
        }, n.target as string);
        console.log("VIOL", rota, v.id, n.target, "\n   ", info);
      }
    }
  }
});
