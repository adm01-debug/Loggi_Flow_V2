import { test, expect } from "@playwright/test";
import { abrirSessao } from "./helpers";
test("probe", async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light" }));
  });
  await abrirSessao(page);
  await page.goto("/coletas");
  await expect(page.locator("#main-content, main").first()).toContainText(/\S/, { timeout: 20000 });
  await page.waitForTimeout(3000);
  const r = await page.evaluate(() => {
    const el = document.querySelector('span[title="Operações"]');
    if (!el) return "sem elemento";
    const pai = el.parentElement!;
    const avo = pai.parentElement!;
    const info = (e: Element) => ({ tag: e.tagName, cls: String(e.className).slice(0, 200), html: e.outerHTML.slice(0, 400) });
    return { el: info(el), pai: info(pai), avo: info(avo), avoBg: getComputedStyle(avo).backgroundColor, paiColor: getComputedStyle(pai).color };
  });
  console.log("PROBE " + JSON.stringify(r, null, 2));
});
