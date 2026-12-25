import { test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { abrirSessao } from "./helpers";
test.use({ viewport: { width: 390, height: 844 } });
test("dump", async ({ page }) => {
  await abrirSessao(page);
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light", gamification: { accentColor: "#ea384c" } }));
  });
  await page.goto("/cotacao-frete");
  await page.waitForTimeout(9000);
  const { violations } = await new AxeBuilder({ page }).include("main, #main-content").withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
  for (const v of violations) {
    for (const n of v.nodes) {
      const info = await page.evaluate((sel) => {
        const el = document.querySelector(sel as string) as HTMLElement | null;
        if (!el) return "sumiu";
        let p: any = el.parentElement, chain = "";
        for (let k = 0; k < 6 && p; k++) { const pc = getComputedStyle(p); chain += ` | <${p.tagName}.${(p.className||"").toString().slice(0,60)} bg=${pc.backgroundColor}`; p = p.parentElement; }
        return `outer=${el.outerHTML.slice(0,300)}${chain}`;
      }, n.target as string);
      console.log("VIOL", n.target, info);
    }
  }
});
