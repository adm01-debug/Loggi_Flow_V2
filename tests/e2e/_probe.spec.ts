import { test } from "@playwright/test";
import { abrirSessao, esperarRenderEstabilizar } from "./helpers";
test("probe", async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light" }));
  });
  await abrirSessao(page);
  await page.goto("/relatorios");
  await esperarRenderEstabilizar(page, "main");
  await page.waitForTimeout(3000);
  const r = await page.evaluate(() => {
    const el = document.querySelector(".tracking-widest.text-muted-foreground, .tracking-widest.uppercase.text-muted-foreground") as HTMLElement | null;
    const get = (e: Element, k: string) => getComputedStyle(e).getPropertyValue(k);
    const raiz = document.documentElement;
    return {
      htmlClass: raiz.className,
      bodyClass: document.body.className,
      htmlBg: get(raiz, "background-color"),
      bodyBg: get(document.body, "background-color"),
      mfHtml: get(raiz, "--muted-foreground"),
      mfBody: get(document.body, "--muted-foreground"),
      fgHtml: get(raiz, "--foreground"),
      fgBody: get(document.body, "--foreground"),
      prefsStored: window.localStorage.getItem("logiflow-user-prefs"),
      el: el ? { cls: el.className, color: get(el, "color"), bg: get(el, "background-color") } : null,
      mainBg: (() => { const m = document.querySelector("main"); return m ? get(m, "background-color") : null; })(),
      primeiroCard: (() => { const c = document.querySelector(".rounded-lg, .card, [class*=card]") as HTMLElement | null; return c ? { cls: c.className, bg: get(c, "background-color") } : null; })(),
    };
  });
  console.log(JSON.stringify(r, null, 2));
});
