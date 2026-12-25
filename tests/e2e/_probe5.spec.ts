import { test } from "@playwright/test";
import { abrirSessao } from "./helpers";
async function usarTemaClaro(page: any) {
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light" }));
  });
}
for (const rota of ["/", "/custos", "/transportadoras"]) {
  test("dump " + rota, async ({ page }) => {
    await abrirSessao(page);
    await usarTemaClaro(page);
    await page.goto(rota);
    await page.waitForTimeout(6000);
    const info = await page.evaluate(() => {
      const out: string[] = ["html.class=" + document.documentElement.className];
      const els = Array.from(document.querySelectorAll(".truncate") as any);
      for (const el of els.slice(0, 14)) {
        const c = getComputedStyle(el);
        if (c.color === "rgb(5, 8, 15)" || c.color === "rgb(248, 250, 252)") continue;
        let p: any = el.parentElement; let chain = "";
        for (let k = 0; k < 4 && p; k++) { chain += ` <${p.tagName}.${(p.className||"").toString().slice(0,30)} bg=${getComputedStyle(p).backgroundColor}`; p = p.parentElement; }
        out.push(`EL ${el.outerHTML.slice(0,120)} col=${c.color}${chain}`);
      }
      return out;
    });
    for (const l of info) console.log("DUMP", rota, l);
  });
}
