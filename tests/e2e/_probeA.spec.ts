import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirSessao, exigirCredenciais } from "./helpers";

const escopos = ["main", "#main-content"];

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
  for (const e of escopos) {
    const n = await page.locator(e).count();
    console.log("ESCOPO", e, "count", n);
  }
  const r = await new AxeBuilder({ page })
    .include("main, #main-content")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const v = r.violations.filter((x) => x.impact === "critical" || x.impact === "serious");
  for (const x of v) {
    console.log("VIOL", x.id, x.nodes.length);
    for (const n of x.nodes.slice(0, 4)) {
      console.log("  TARGET", JSON.stringify(n.target));
      console.log("  HTML", n.html.slice(0, 300));
    }
  }
  console.log("TOTAL", v.length);
  expect(v.length).toBe(0);
});