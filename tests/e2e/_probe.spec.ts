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
    const el = document.querySelector('span[aria-current="page"]') as HTMLElement | null;
    if (!el) return "sem elemento";
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, color: cs.color, bgImage: cs.backgroundImage, bgVar: getComputedStyle(document.documentElement).getPropertyValue("--primary"), pai: el.parentElement?.parentElement?.className };
  });
  console.log("PROBE " + JSON.stringify(r, null, 2));
});
