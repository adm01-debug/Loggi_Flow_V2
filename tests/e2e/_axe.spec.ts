import { test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao } from "./helpers";
import fs from "node:fs";

test("ancestrais do combobox", async ({ page }) => {
  test.setTimeout(180_000);
  await abrirSessao(page);
  await page.addInitScript(() => window.localStorage.setItem("theme", "light"));
  await page.goto("/");
  await page.locator("#main-content, main").first().waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForTimeout(9000);
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const bn = r.violations.filter((v) => v.id === "button-name");
  const dados = await page.evaluate(() => {
    const alvos = Array.from(document.querySelectorAll('[role="combobox"]')).filter((el) => {
      const rotulo = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby");
      return !rotulo && !(el.textContent || "").trim();
    });
    return alvos.map((el) => {
      const pais: string[] = [];
      let p: Element | null = el;
      for (let i = 0; i < 8 && p; i++) {
        const attrs = Array.from(p.attributes).filter((a) => a.name === "id" || a.name.startsWith("data-") || a.name === "aria-label").map((a) => `${a.name}="${a.value}"`).join(" ");
        pais.push(`${p.tagName}.${String(p.className).slice(0, 120)} ${attrs}`);
        p = p.parentElement;
      }
      return { html: el.outerHTML.slice(0, 260), pais };
    });
  });
  fs.writeFileSync("/tmp/cb3.json", JSON.stringify({ n: bn.length, dados }, null, 1));
});
