import { test, expect } from "@playwright/test";
import { abrirSessao, exigirCredenciais } from "./helpers";

test("probe", async ({ page }) => {
  exigirCredenciais();
  test.slow();
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "logiflow-user-prefs",
      JSON.stringify({ theme: "light", gamification: { accentColor: "#ea384c" }, density: "comfortable" }),
    );
  });
  await abrirSessao(page);
  await page.goto("/transportadoras");
  await expect(page.locator("#main-content").first()).toBeAttached({ timeout: 20000 });
  const info = await page.locator("[aria-label='Exportar transportadoras']").first().evaluate((el) => {
    const s = getComputedStyle(el);
    const raiz = getComputedStyle(document.documentElement);
    return {
      fontPx: s.fontSize,
      peso: s.fontWeight,
      letterSpacing: s.letterSpacing,
      cor: s.color,
      uiPadding: raiz.getPropertyValue("--ui-padding"),
      densFont: raiz.getPropertyValue("--density-font-size"),
      varsInline: document.documentElement.getAttribute("style")?.slice(0, 600) ?? "",
      avoOp: getComputedStyle(el.parentElement!.parentElement!).opacity,
    };
  });
  console.log("INFO", JSON.stringify(info));
  const estilos = await page.evaluate(() => {
    const out: string[] = [];
    for (const sh of Array.from(document.styleSheets)) {
      let regras: CSSRuleList | undefined;
      try {
        regras = sh.cssRules;
      } catch {
        continue;
      }
      if (!regras) continue;
      for (const r of Array.from(regras)) {
        const texto = r.cssText;
        if (texto.includes("font-size: 0.7") || texto.includes("font-size:0.7") || /font-size:\s*0\.[0-7]/.test(texto)) out.push(texto.slice(0, 200));
      }
    }
    return out.slice(0, 20);
  });
  for (const e of estilos) console.log("REGRA", e);
  expect(true).toBe(true);
});