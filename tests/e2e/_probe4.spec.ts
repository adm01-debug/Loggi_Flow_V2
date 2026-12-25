import { test } from "@playwright/test";
import { abrirSessao } from "./helpers";
async function usarTemaClaro(page: any) {
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light" }));
  });
}
test("dump", async ({ page }) => {
  await abrirSessao(page);
  await usarTemaClaro(page);
  await page.goto("/coletas");
  await page.waitForTimeout(6000);
  const info = await page.evaluate(() => {
    const out: string[] = ["html.class=" + document.documentElement.className];
    const els = Array.from(document.querySelectorAll(".tracking-wider.uppercase"));
    for (const el of els.slice(0, 8)) {
      const c = getComputedStyle(el as HTMLElement);
      let p: HTMLElement | null = el.parentElement;
      let chain = "";
      for (let k = 0; k < 3 && p; k++) { chain += ` <${p.tagName}.${(p.className||"").toString().slice(0,40)} bg=${getComputedStyle(p).backgroundColor}`; p = p.parentElement; }
      out.push(`EL "${(el as HTMLElement).outerHTML.slice(0,140)}" col=${c.color}${chain}`);
    }
    return out;
  });
  for (const l of info) console.log("DUMP", l);
});
