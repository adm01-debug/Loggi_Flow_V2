import { test } from "@playwright/test";
import { abrirSessao } from "./helpers";
test("dump", async ({ page }) => {
  await abrirSessao(page);
  await page.goto("/envios");
  await page.waitForTimeout(6000);
  const info = await page.evaluate(() => {
    const selPath = (el: any) => { const out = []; let p = el; for (let k = 0; k < 7 && p; k++) { out.push(`${p.tagName}.${(p.className||"").toString().slice(0,50)}`); p = p.parentElement; } return out.join(" << "); };
    const out: string[] = ["html.class=" + document.documentElement.className];
    for (const sel of [".border-primary\\/30 > .min-w-0.flex-1 > .truncate", ".py-1 > .tracking-wider.uppercase", ".hover\\:bg-muted\\/50.p-2.cursor-pointer:nth-child(2) > .min-w-0.flex-1 > .truncate"]) {
      const els = Array.from(document.querySelectorAll(sel) as any);
      out.push("SEL " + sel + " -> " + els.length);
      for (const el of els.slice(0, 3)) {
        const c = getComputedStyle(el);
        let p: any = el.parentElement; let chain = "";
        for (let k = 0; k < 5 && p; k++) { chain += ` <${p.tagName}.${(p.className||"").toString().slice(0,45)} bg=${getComputedStyle(p).backgroundColor} col=${getComputedStyle(p).color}`; p = p.parentElement; }
        out.push(`EL ${el.outerHTML.slice(0,90)} col=${c.color}${chain}`);
        out.push("PATH " + (el.compareDocumentPosition ? "" : "") + selPath(el));
      }
    }
    return out;
  });
  for (const l of info) console.log("DUMP", l);
});
