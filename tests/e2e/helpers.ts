import { expect, type Page } from "@playwright/test";

// Usuario semeado dedicado ao E2E. As credenciais vem dos secrets do repositorio
// (E2E_EMAIL / E2E_PASSWORD) - ver tests/e2e/README.md.
export const EMAIL = process.env.E2E_EMAIL ?? "";
export const SENHA = process.env.E2E_PASSWORD ?? "";

export function exigirCredenciais() {
  if (!EMAIL || !SENHA) {
    throw new Error(
      "defina E2E_EMAIL e E2E_PASSWORD (secrets do repositorio) - ver tests/e2e/README.md",
    );
  }
}

/** Login pela tela real (/auth) ate a sessao entrar. */
export async function autenticar(page: Page) {
  exigirCredenciais();
  await page.goto("/auth");
  await page.fill("#login-email", EMAIL);
  await page.fill("#login-password", SENHA);
  await page.locator('form:has(#login-email) button[type="submit"]').click();
  await sairDoLogin(page);
}

/**
 * Espera a sessão sair de /auth. "Login realizado com sucesso!" marca o instante
 * em que a credencial foi aceita; a navegação é do router. A expectativa pura de
 * URL estourava com timeout de 20s sem dizer se o login falhou ou se a rota não
 * trocou — daí o despejo do que a tela está mostrando na falha.
 */
export async function sairDoLogin(page: Page) {
  const sucesso = page.getByText("Login realizado com sucesso!");
  try {
    await Promise.race([
      page.waitForURL((url) => !url.pathname.startsWith("/auth"), {
        timeout: 20_000,
      }),
      sucesso.waitFor({ state: "visible", timeout: 20_000 }),
    ]);
    await expect(page).not.toHaveURL(/\/auth/, { timeout: 10_000 });
  } catch (erro) {
    const corpo = await page
      .locator("body")
      .innerText()
      .catch(() => "<sem texto: pagina nao respondeu>");
    throw new Error(
      `login nao saiu de /auth (url=${page.url()}):\n${corpo.slice(0, 1200)}\n${String(erro)}`,
    );
  }
}

/** Titulo da tela de falha do ErrorBoundary - a suite usa a ausencia dele como sinal de saude. */
export const FALHA_CRITICA = "Recuperação de Falha Crítica";
