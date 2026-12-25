import { test } from "@playwright/test";
import { abrirSessao } from "./helpers";

test("debug abrirSessao", async ({ page }) => {
  page.on("pageerror", (e) => console.log("PAGEERROR:", e.message.slice(0, 300)));
  page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE_ERR:", m.text().slice(0, 300)); });
  page.on("response", (r) => { const u = r.url(); if (/auth\/v1|rest\/v1|functions\/v1/.test(u) && r.status() >= 400) console.log("HTTP", r.status(), new URL(u).pathname.slice(0, 80)); });
  const t = Date.now();
  await abrirSessao(page);
  console.log("ABRIR_SESSAO_OK em", Date.now() - t, "ms url=", page.url());
});
