import { expect, type Page } from "@playwright/test";

// Usuario semeado dedicado ao E2E. As credenciais vem dos secrets do repositorio
// (E2E_EMAIL / E2E_PASSWORD) - ver tests/e2e/README.md.
export const EMAIL = process.env.E2E_EMAIL ?? "";
export const SENHA = process.env.E2E_PASSWORD ?? "";

/**
 * Semeia a sessão do usuário de teste para a execução da CI.
 *
 * Só a CI chama isto. O job do E2E roda o **build de produção** servido em
 * `127.0.0.1:8099`, e o `validate-login` restringe o CORS à origem do deploy
 * (`ALLOWED_ORIGINS` só ecoa `https://loggi-flow-v2.vercel.app`). Na CI a chamada
 * é bloqueada pelo navegador → `log-login-attempt` também → e a navegação para
 * "/" que vem depois nunca acontece.
 *
 * Aqui o token nasce do mesmo GoTrue com a mesma chave pública do bundle e entra
 * no formato que o supabase-js lê do localStorage. O 2FA é decidido pelo
 * `getAuthenticatorAssuranceLevel()` da sessão real, então o portão continua sendo
 * exercitado de verdade. Localmente (dev server) não há CORS a restringir e o
 * fluxo da tela roda inteiro.
 */
export async function semearSessaoDaCi(page: Page) {
  exigirCredenciais();
  const url = process.env.VITE_SUPABASE_URL;
  const chave = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !chave) {
    throw new Error(
      "defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY - ver tests/e2e/README.md",
    );
  }
  const resposta = await page.request.post(
    `${url.replaceAll("/", "")}/auth/v1/token?grant_type=password`,
    {
      headers: { apikey: chave, "Content-Type": "application/json" },
      data: { email: EMAIL, password: SENHA },
    },
  );
  if (!resposta.ok()) {
    throw new Error(
      `GoTrue recusou ${EMAIL}: ${resposta.status()} ${(await resposta.text()).slice(0, 300)}`,
    );
  }
  const sessao = await resposta.json();
  const ref = new URL(url).hostname.split(".")[0];
  await page.addInitScript(
    ([storageKey, valor]) => {
      window.localStorage.setItem(storageKey, valor);
    },
    [`sb-${ref}-auth-token`, JSON.stringify(sessao)],
  );
}

/** Quem já tem sessão não pode ficar em /auth. */
export async function abrirSessao(page: Page) {
  if (process.env.CI) {
    await semearSessaoDaCi(page);
    await page.goto("/");
    await sairDoLogin(page);
    return;
  }
  await autenticar(page);
}

export function exigirCredenciais() {
  if (!EMAIL || !SENHA) {
    throw new Error(
      "defina E2E_EMAIL e E2E_PASSWORD (secrets do repositorio) - ver tests/e2e/README.md",
    );
  }
}

/**
 * Respostas e mensagens de erro do GoTrue durante o login. Sem isso a falha do
 * E2E era so "nao saiu de /auth", que nao diz se a credencial foi recusada, se
 * o IP estava bloqueado ou se o app nao trocou de rota.
 */
const REGISTRO_AUTH: string[] = [];

export function registrarAuth(page: Page) {
  REGISTRO_AUTH.length = 0;
  page.on("response", (resposta) => {
    const url = resposta.url();
    if (
      !/\/auth\/v1\/|functions\/v1\/(validate-login|log-login-attempt)/.test(
        url,
      )
    ) {
      return;
    }
    REGISTRO_AUTH.push(`${resposta.status()} ${new URL(url).pathname}`);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") REGISTRO_AUTH.push(`console: ${msg.text()}`);
  });
}

/** Login pela tela real (/auth) ate a sessao entrar. */
export async function autenticar(page: Page) {
  exigirCredenciais();
  registrarAuth(page);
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
      `login nao saiu de /auth (url=${page.url()}):\n${corpo.slice(-1500)}\n` +
        `chamadas de auth: ${REGISTRO_AUTH.join(" | ") || "<nenhuma>"}\n${String(erro)}`,
    );
  }
}

/** Titulo da tela de falha do ErrorBoundary - a suite usa a ausencia dele como sinal de saude. */
export const FALHA_CRITICA = "Recuperação de Falha Crítica";
