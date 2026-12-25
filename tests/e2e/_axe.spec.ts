import { test } from "@playwright/test";
import { abrirSessao } from "./helpers";
import fs from "node:fs";

test("quem e o combobox vazio", async ({ page }) => {
  test.setTimeout(180_000);
  await abrirSessao(page);
  await page.addInitScript(() => window.localStorage.setItem("theme", "light"));
  await page.goto("/");
  await page.locator("#main-content, main").first().waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForTimeout(8000);
  const info = await page.evaluate(() => {
    const out: any[] = [];
    document.querySelectorAll('[role="combobox"]').forEach((el) => {
      const nome = (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || "").trim();
      const txt = (el.textContent || "").trim();
      if (!nome && !txt) {
        const pais: string[] = [];
        let p: Element | null = el;
        for (let i = 0; i < 5 && p; i++) { p = p.parentElement; if (p) pais.push(p.tagName + "." + String(p.className).slice(0, 90)); }
        out.push({ html: el.outerHTML.slice(0, 420), pais });
      }
    });
    return out;
  });
  fs.writeFileSync("/tmp/combobox.json", JSON.stringify(info, null, 1));
});
