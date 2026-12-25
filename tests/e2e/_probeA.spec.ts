const { test } = require("@playwright/test");
const { AxeBuilder } = require("@axe-core/playwright");

test("probe", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem("theme", "light");
  });
  await page.goto("/transportadoras");
  await page.waitForTimeout(6000);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).include("main, #main-content").analyze();
  const v = r.violations.filter(x => x.impact === "critical" || x.impact === "serious");
  for (const x of v) {
    console.log("VIOL", x.id, x.nodes.length);
    for (const n of x.nodes.slice(0, 4)) {
      console.log("  TARGET", JSON.stringify(n.target));
      console.log("  HTML", n.html.slice(0, 300));
      console.log("  MSG", (n.any[0] && n.any[0].message) || "");
    }
  }
  console.log("TOTAL", v.length);
});