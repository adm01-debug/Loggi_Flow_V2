import { test, expect } from "@playwright/test";
import { abrirSessao } from "./helpers";
test("probe", async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light" }));
  });
  await abrirSessao(page);
  await page.goto("/relatorios");
  await expect(page.locator("#main-content, main").first()).toContainText(/\S/, { timeout: 20000 });
  await page.waitForTimeout(3000);
  const r = await page.evaluate(() => {
    const all = Array.from(document.querySelectorAll("*")) as HTMLElement[];
    const el = all.find((e) => e.className && typeof e.className === "string" && e.className.includes("tracking-widest") && e.offsetParent !== null) || null;
    const get = (e: Element, k: string) => getComputedStyle(e).getPropertyValue(k);
    const raiz = document.documentElement;
    const chain: string[] = [];
    let cur: HTMLElement | null = el;
    while (cur && chain.length < 8) { chain.push(cur.tagName + "." + String(cur.className).slice(0, 80) + " | bg=" + get(cur, "background-color")); cur = cur.parentElement; }
    return {
      htmlClass: raiz.className,
      bodyClass: document.body.className,
      htmlBg: get(raiz, "background-color"),
      bodyBg: get(document.body, "background-color"),
      mfHtml: get(raiz, "--muted-foreground"),
      fgHtml: get(raiz, "--foreground"),
      prefs: window.localStorage.getItem("logiflow-user-prefs"),
      el: el ? { cls: el.className, color: get(el, "color"), text: (el.textContent||"").slice(0,40) } : null,
      chain,
      bodyTokens: ["--background","--foreground","--card","--muted-foreground","--sidebar-background"].map((v) => v + "=" + get(document.body, v)),
      rootStyle: (document.documentElement.getAttribute("style") || "").slice(0, 400),
    };
  });
  console.log("PROBE " + JSON.stringify(r, null, 2));
});
