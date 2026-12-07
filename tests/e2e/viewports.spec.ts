import { test, expect, type Page } from "@playwright/test";
import { FALHA_CRITICA, abrirSessao, exigirCredenciais } from "./helpers";

/**
 * Etapa 168 do PLANO_UX_NAVEGACAO_200_ETAPAS: as tres larguras que decidem o
 * layout (360 = celular, 768 = tablet, 1280 = desktop) sem rolagem lateral.
 *
 * O corte do menu e `md` (768px): abaixo dele a barra inferior aparece e o menu
 * lateral fica oculto (`MobileBottomNav.tsx`, `MainLayout.tsx`).
 */
const LARGURAS = [360, 768, 1280] as const;

async function semRolagemLateral(page: Page, largura: number) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  const medidas = await page.evaluate(() => ({
    conteudo: document.documentElement.scrollWidth,
    tela: document.documentElement.clientWidth,
  }));
  expect(
    medidas.conteudo,
    `a ${largura}px o conteudo tem ${medidas.conteudo}px para uma tela de ${medidas.tela}px`,
  ).toBeLessThanOrEqual(medidas.tela + 1);
}

test.describe("viewport - tela de login", () => {
  for (const largura of LARGURAS) {
    test(`a ${largura}px o login cabe na tela`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto("/auth");
      await expect(page.locator("#login-email")).toBeVisible();
      await semRolagemLateral(page, largura);
    });
  }
});

test.describe("viewport - app autenticado", () => {
  test.beforeEach(() => {
    exigirCredenciais();
  });

  for (const largura of LARGURAS) {
    test(`a ${largura}px a navegacao e a certa e nao rola de lado`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await abrirSessao(page);
      await page.goto("/coletas");
      await expect(page.locator("body")).not.toContainText(FALHA_CRITICA);
      await semRolagemLateral(page, largura);

      const menuLateral = page.locator("#main-navigation");
      const barraInferior = page.getByRole("navigation", {
        name: "Mobile navigation",
      });

      if (largura < 768) {
        await expect(menuLateral).toBeHidden();
        await expect(barraInferior).toBeVisible();
        // O Voltar precisa estar alcancavel no celular.
        await expect(barraInferior.getByRole("button").first()).toBeVisible();
      } else {
        await expect(menuLateral).toBeVisible();
        await expect(barraInferior).toBeHidden();
      }
    });
  }
});
