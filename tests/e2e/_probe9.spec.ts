import { test } from "@playwright/test";
import { abrirSessao } from "./helpers";
test.use({ viewport: { width: 390, height: 844 } });
test("dump", async ({ page }) => {
  await abrirSessao(page);
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light", gamification: { accentColor: "#ea384c" } }));
  });
  for (const rota of ["/", "/coletas"]) {
    await page.goto(rota);
    await page.waitForTimeout(8000);
    const out = await page.evaluate(() => {
      const res: string[] = [];
      const toggles = document.querySelectorAll("[data-sidebar=\"trigger\"], [data-mobile-nav-trigger], button[aria-expanded]"); res.push("toggles=" + toggles.length + " " + Array.from(toggles).slice(0,6).map((t:any)=>t.outerHTML.slice(0,120)).join(" ## "));
      document.querySelectorAll("#main-navigation button, aside button").forEach((b, i) => {
        const hasName = !!(b.getAttribute("aria-label") || (b.textContent||"").trim() || b.getAttribute("title"));
        if (!hasName) {
          const r = b.getBoundingClientRect();
          let p: any = b.parentElement, chain = "";
          for (let k = 0; k < 4 && p; k++) { chain += ` <${p.tagName}.${(p.className||"").toString().slice(0,60)}`; p = p.parentElement; }
          res.push(`#${i} rect=${Math.round(r.width)}x${Math.round(r.height)} top=${Math.round(r.top)} html=${b.outerHTML.slice(0,200)} CHAIN${chain}`);
        }
      });
      return res;
    });
    for (const l of out) console.log("NONAME", rota, l);
  }
});
