import { test, chromium } from "@playwright/test";
import { abrirSessao } from "./helpers";
test("tema", async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const logs: string[] = [];
  page.on("console", (m) => { const t = m.text(); if (/pref|theme|accent|user/i.test(t)) logs.push(t.slice(0, 200)); });
  await abrirSessao(page);
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light", gamification: { accentColor: "#ea384c" } }));
    const raiz = document.documentElement;
    let g = false;
    new MutationObserver(() => { if (g) return; g = true; try { if (!raiz.classList.contains("light")) { raiz.classList.remove("dark"); raiz.classList.add("light"); } } finally { g = false; } }).observe(raiz, { attributes: true, attributeFilter: ["class"] });
  });
  await page.goto("/coletas");
  for (const t of [0.5, 1, 2, 4, 6]) {
    await page.waitForTimeout(t * 1000);
    const st = await page.evaluate(() => ({ cls: document.documentElement.className, pref: window.localStorage.getItem("logiflow-user-prefs"), primary: getComputedStyle(document.documentElement).getPropertyValue("--primary") }));
    console.log("ST", JSON.stringify(st));
  }
  for (const l of logs.slice(0, 15)) console.log("LOG", l);
  await browser.close();
});
