import { test } from "@playwright/test";
import fs from "node:fs";
import { abrirSessao } from "./helpers";

test("quem mexe em html.class", async ({ page }) => {
  await page.addInitScript({ content: fs.readFileSync("tests/e2e/_patch.js", "utf8") });
  await page.addInitScript(() => {
    window.localStorage.setItem("logiflow-user-prefs", JSON.stringify({ theme: "light" }));
  });
  await abrirSessao(page);
  await page.goto("/");
  await page.waitForTimeout(9000);
  console.log("LOGSTART");
  console.log(JSON.stringify(await page.evaluate(() => (window as any).__darkLog), null, 1));
  console.log("LOGEND");
});
