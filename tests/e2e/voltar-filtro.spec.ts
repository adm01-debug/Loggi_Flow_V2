import { test, expect } from "@playwright/test";
import { FALHA_CRITICA, abrirSessao, exigirCredenciais } from "./helpers";

/**
 * Etapa 044 do plano de UX: o Voltar nao pode custar o filtro nem a linha.
 *
 * As etapas 033/035 mudaram os hooks (filtro e dialogo na URL); este spec roda
 * as duas coisas no navegador de verdade, sobre a listagem de entregas, que e a
 * tela com mais estado de navegacao do app.
 */
test.describe("Voltar preserva o contexto da listagem", () => {
  test.beforeEach(async ({ page }) => {
    exigirCredenciais();
    await abrirSessao(page);
    await page.goto("/envios");
    await expect(page.locator("[data-filtro-busca]")).toBeVisible({
      timeout: 20_000,
    });
  });

  test("Voltar do navegador desfaz o filtro de status e fica na listagem", async ({
    page,
  }) => {
    await page.locator("[data-filtro-status]").click();
    await page
      .getByRole("option")
      .filter({ hasNotText: "Todos os Status" })
      .first()
      .click();

    await expect
      .poll(() => new URL(page.url()).searchParams.get("status"), {
        timeout: 20_000,
      })
      .not.toBeNull();

    await page.goBack();

    await expect
      .poll(() => new URL(page.url()).searchParams.get("status"))
      .toBeNull();
    await expect(page.locator("[data-filtro-busca]")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(FALHA_CRITICA);
  });

  test("Voltar do detalhe devolve a mesma linha, com o filtro aplicado", async ({
    page,
  }) => {
    const cartoes = page.locator("[data-envio-id]");
    // O projeto de teste pode estar sem entregas: sem linha nao ha detalhe para
    // abrir, e o caso perde o sentido em vez de falhar por falta de dado.
    test.skip((await cartoes.count()) === 0, "projeto de teste sem entregas");

    await page.locator("[data-filtro-status]").click();
    await page
      .getByRole("option")
      .filter({ hasNotText: "Todos os Status" })
      .first()
      .click();
    await expect
      .poll(() => new URL(page.url()).searchParams.get("status"), {
        timeout: 20_000,
      })
      .not.toBeNull();

    const id = await cartoes.first().getAttribute("data-envio-id");
    await cartoes.first().locator('button[aria-label*="entrega"]').click();
    await page.getByRole("menuitem", { name: /ver detalhes/i }).click();

    await expect
      .poll(() => new URL(page.url()).pathname, { timeout: 20_000 })
      .toContain(`/envios/${id}`);

    await page.goBack();

    await expect(page.locator(`[data-envio-id="${id}"]`)).toBeVisible({
      timeout: 20_000,
    });
    await expect
      .poll(() => new URL(page.url()).searchParams.get("status"))
      .not.toBeNull();
  });

  test("o filtro aplicado sobrevive ao recarregar a pagina", async ({ page }) => {
    await page.locator("[data-filtro-status]").click();
    await page
      .getByRole("option")
      .filter({ hasNotText: "Todos os Status" })
      .first()
      .click();
    const comFiltro = page.url();
    await expect
      .poll(() => new URL(comFiltro).searchParams.get("status"))
      .not.toBeNull();

    await page.reload();

    await expect
      .poll(() => new URL(page.url()).searchParams.get("status"), {
        timeout: 20_000,
      })
      .toBe(new URL(comFiltro).searchParams.get("status"));
    await expect(page.locator("body")).not.toContainText(FALHA_CRITICA);
  });
});

