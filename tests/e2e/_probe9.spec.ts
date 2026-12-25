import { test } from "@playwright/test";
import { abrirSessao } from "./helpers";
async function temaClaro(page: any) {
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light", gamification: { accentColor: "#ea384c" } }));
  });
}
test("dump", async ({ page }) => {
  await abrirSessao(page);
  await temaClaro(page);
  await page.goto("/envios");
  await page.waitForTimeout(6000);
  const info = await page.evaluate(() => {
    const out: string[] = ["html=" + document.documentElement.className];
    const el = document.querySelector(".hover\\:bg-muted\\/50.p-2.cursor-pointer:nth-child(5) .truncate") as HTMLElement | null;
    if (el) {
      const c = getComputedStyle(el);
      let p: any = el.parentElement; let chain = "";
      for (let k = 0; k < 9 && p; k++) { const pc = getComputedStyle(p); chain += `\n   <${p.tagName}.${(p.className||"").toString().slice(0,60)} bg=${pc.backgroundColor} col=${pc.color} opacity=${pc.opacity}`; p = p.parentElement; }
      out.push(`EL ${el.outerHTML.slice(0,120)} col=${c.color}${chain}`);
    } else out.push("nao achou");
    return out;
  });
  for (const l of info) console.log("DUMP", l);
});
