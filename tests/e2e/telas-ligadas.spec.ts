import { test, expect, type Page } from "@playwright/test";
import { FALHA_CRITICA, abrirSessao, exigirCredenciais } from "./helpers";

/**
 * Controles que existiam no código sem uso e foram ligados às telas.
 * Só leitura: abre a tela com o usuário de teste (perfil comum) e confere que o
 * controle aparece. Telas restritas a administrador ficam de fora.
 */
async function abrirTela(page: Page, rota: string) {
  exigirCredenciais();
  await abrirSessao(page);
  await page.goto(rota);
  await expect(page.locator("#main-navigation")).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.locator("body")).not.toContainText(FALHA_CRITICA);
}

test.describe("Loggi Flow E2E - telas ligadas", () => {
  test("o início mostra a cotação rápida", async ({ page }) => {
    await abrirTela(page, "/");

    await expect(page.getByText("Cotação Rápida").first()).toBeVisible({
      timeout: 20_000,
    });
  });

  for (const rota of ["/despachos", "/notificacoes"]) {
    test(`${rota} tem o filtro por período`, async ({ page }) => {
      await abrirTela(page, rota);

      await expect(
        page.getByRole("button", { name: /Selecione o período/ }),
      ).toBeVisible({ timeout: 20_000 });
    });
  }

  test("o mapa de rotas tem o botão Atualizar", async ({ page }) => {
    await abrirTela(page, "/mapa-rotas");

    await expect(
      page.getByRole("button", { name: /^Atualizar$|^Atualizando/ }),
    ).toBeVisible({ timeout: 20_000 });
  });

  test("o calendário filtra por transportadora", async ({ page }) => {
    await abrirTela(page, "/calendario");

    const filtro = page.getByLabel("Transportadora", { exact: true });
    await expect(filtro).toBeEnabled({ timeout: 20_000 });
    await filtro.click();
    await expect(
      page.getByRole("option", { name: "Todas as transportadoras" }),
    ).toBeVisible();
  });
});
