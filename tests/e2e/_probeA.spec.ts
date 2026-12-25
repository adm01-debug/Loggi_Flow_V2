import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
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
  await expect(page.locator("#main-content, main").first()).toContainText(/transportadora/i, { timeout: 20000 });
  await expect(page.locator("#main-content").first()).toBeAttached({ timeout: 20000 });
  console.log("MAIN count", await page.locator("main").count(), "MAINC count", await page.locator("#main-content").count());
  const r = await new AxeBuilder({ page })
    .include("#main-content, main")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const v = r.violations.filter((x) => x.impact === "critical" || x.impact === "serious");
  for (const x of v) {
    console.log("VIOL", x.id, x.nodes.length);
    for (const n of x.nodes.slice(0, 6)) {
      console.log("  TARGET", JSON.stringify(n.target));
      console.log("  HTML", n.html.slice(0, 300));
      console.log("  ANY", JSON.stringify(n.any.map((a) => a.message)).slice(0, 400));
    }
  }
  console.log("TOTAL", v.length);
  expect(v.length).toBe(0);
});