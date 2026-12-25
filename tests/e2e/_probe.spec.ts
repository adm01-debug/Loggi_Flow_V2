import { test, expect } from "@playwright/test";
import { abrirSessao } from "./helpers";
test("probe", async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light" }));
  });
  await abrirSessao(page);
  await page.goto("/");
  await expect(page.locator("#main-content, main").first()).toContainText(/\S/, { timeout: 20000 });
  await page.waitForTimeout(3000);
  const r = await page.evaluate(() => {
    const all = Array.from(document.querySelectorAll("*")) as HTMLElement[];
    const el = all.find((e) => String(e.className).includes("tracking-[0.4em]") && e.offsetParent !== null);
    if (!el) return "sem elemento";
    const info = (e: Element) => ({ tag: e.tagName, txt: (e.textContent || "").slice(0, 50), cls: String(e.className).slice(0, 160), bg: getComputedStyle(e).backgroundColor, color: getComputedStyle(e).color });
    const chain: any[] = [];
    let cur: HTMLElement | null = el;
    for (let i = 0; i < 5 && cur; i++) { chain.push(info(cur)); cur = cur.parentElement; }
    return chain;
  });
  console.log("PROBE " + JSON.stringify(r, null, 2));
});
