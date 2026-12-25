import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao } from "./helpers";
test("probe", async ({ page }) => {
  test.setTimeout(150000);
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light" }));
  });
  await abrirSessao(page);
  await page.goto("/relatorios");
  await expect(page.locator("#main-content, main").first()).toContainText(/\S/, { timeout: 20000 });
  await page.waitForTimeout(3000);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
  const cc = violations.find((v) => v.id === "color-contrast");
  const out = (cc?.nodes ?? []).slice(0, 6).map((n) => ({
    target: n.target,
    msg: (n.any[0]?.message ?? "").slice(0, 400),
    data: JSON.stringify(n.any[0]?.data ?? {}).slice(0, 400),
  }));
  console.log("PROBE " + JSON.stringify({ htmlClass: await page.evaluate(() => document.documentElement.className), out }, null, 2));
});
