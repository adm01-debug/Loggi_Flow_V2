import { chromium, expect, type Page } from "@playwright/test";

/** Par de tokens do usuario semeado, pronto para ser injetado em qualquer contexto. */
export interface SessaoDaCi {
  origem: string;
  chave: string;
  valor: Record<string, unknown>;
}

// Usuario semeado dedicado ao E2E. As credenciais vem dos secrets do repositorio
// (E2E_EMAIL / E2E_PASSWORD) - ver tests/e2e/README.md.
export const EMAIL = process.env.E2E_EMAIL ?? "";
export const SENHA = process.env.E2E_PASSWORD ?? "";

/** Endereço público da API do projeto — o mesmo que o bundle do app usa. */
function apiDoProjeto(): string {
  const url = process.env.VITE_SUPABASE_URL;
  if (!url) {
    throw new Error("defina VITE_SUPABASE_URL - ver tests/e2e/README.md");
  }
  return url.replaceAll("/", "");
}

/**
 * Chave `service_role` do projeto, necessária para emitir o link de acesso.
 *
 * A Management API não abre a rota de `generate_link`, por isso a CI fala com o
 * GoTrue do projeto pelo próprio endereço público. A chave é lida uma vez por
 * processo — rotacionar a chave no Supabase não exige mexer no repositório —
 * e guardada: sem o cache, cada um dos 21 testes gastava uma ida à Management
 * API antes de conseguir emitir o link (custava a maior parte do job E2E).
 */
let chaveEmCache: string | undefined;

async function chaveDeServico(): Promise<string> {
  const pronta = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (pronta) return pronta;
  if (chaveEmCache) return chaveEmCache;

  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const projeto = process.env.SUPABASE_PROJECT_REF?.trim();
  if (!token || !projeto) {
    throw new Error(
      "a CI precisa de SUPABASE_ACCESS_TOKEN e SUPABASE_PROJECT_REF para abrir a sessão do usuário de teste",
    );
  }
  const resposta = await fetch(
    `https://api.supabase.com/v1/projects/${projeto}/api-keys?reveal=true`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!resposta.ok) {
    throw new Error(
      `api-keys recusou o SUPABASE_ACCESS_TOKEN: ${resposta.status} ${(await resposta.text()).slice(0, 200)}`,
    );
  }
  const chaves: { name: string; api_key: string }[] = await resposta.json();
  const servico = chaves.find((c) => c.name === "service_role")?.api_key;
  if (!servico)
    throw new Error(`o projeto ${projeto} não expôs a chave service_role`);
  chaveEmCache = servico;
  return servico;
}

/**
 * Abre a sessão do usuário de teste na CI.
 *
 * O job do E2E roda no GitHub Actions, onde `E2E_PASSWORD` é um secret para o
 * qual ninguém tem o valor: a senha do usuário semeado não pode ser recuperada,
 * só rotacionada. Por isso a CI não faz login por senha — ela entra com um link
 * de uso único do GoTrue, que autentica o usuário sem conhecer a senha.
 *
 * Antes disto a CI passava `E2E_PASSWORD` para o formulário e recebia
 * `invalid_credentials` do GoTrue em toda jornada autenticada.
 */
async function linkDeAcesso(): Promise<string> {
  const chave = await chaveDeServico();
  const destino = new URL(process.env.E2E_BASE_URL ?? "http://127.0.0.1:8099/");
  const resposta = await fetch(
    `${apiDoProjeto()}/auth/v1/admin/generate_link`,
    {
      method: "POST",
      headers: {
        apikey: chave,
        Authorization: `Bearer ${chave}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "magiclink",
        email: EMAIL,
        redirect_to: `${destino.origin}/`,
      }),
    },
  );
  if (!resposta.ok) {
    throw new Error(
      `generate_link recusou ${EMAIL}: ${resposta.status} ${(await resposta.text()).slice(0, 300)}`,
    );
  }
  const { action_link: link } = await resposta.json();
  if (!link) throw new Error(`generate_link sem action_link para ${EMAIL}`);
  return link as string;
}

/**
 * Troca o link de uso único pela sessão real e a guarda no storage do app.
 *
 * O `verify` do GoTrue responde 303 para o app com `#access_token=...`; o
 * `supabase-js` no bundle (`detectSessionInUrl`) troca esse hash pela sessão e
 * o app limpa a URL. Depois disto a sessão está onde o resto da aplicação
 * procura, e nenhum spec precisa saber de token.
 */
async function sessaoPeloLink(page: Page, link: string): Promise<void> {
  await registrarAuth(page);
  await page.goto(link);
  const ref = new URL(apiDoProjeto()).hostname.split(".")[0];
  const chave = `sb-${ref}-auth-token`;
  const ler = () =>
    page.evaluate((nome) => window.localStorage.getItem(nome), chave);

  await page
    .waitForFunction((nome) => localStorage.getItem(nome) !== null, chave, {
      timeout: 9_000,
    })
    .catch(() => undefined);
  if (await ler()) return;

  // O app não trocou o hash pela sessão. O GoTrue confirma que
  // `http://127.0.0.1:8099/` está na `uri_allow_list` do projeto (responde 303
  // para ela, medido com token inválido), então a causa não é URL recusada. A
  // troca do hash pela sessão ainda pode se perder no boot do app em CI; o
  // verify direto abaixo não depende do redirect nem do `detectSessionInUrl`.
  await trocarLinkPorSessao(page, link, chave);

  if (!(await ler())) {
    throw new Error(
      `o link de acesso não virou sessão, nem pelo redirect do app nem pelo verify direto ` +
        `(url=${page.url()}, chamadas=${REGISTRO_AUTH.join(", ")})`,
    );
  }
}

/**
 * Troca o link de uso único pela sessão sem depender do redirect do GoTrue.
 *
 * O `verify` também devolve os tokens no corpo quando não há `redirect_to`, e
 * esse caminho não passa pela allowlist de URLs — conferido contra o projeto:
 * sem `redirect_to` a resposta é JSON (`403 otp_expired` para um token
 * inválido), com `redirect_to` é `303`. Os tokens vão para o mesmo storage que
 * o `detectSessionInUrl` usaria.
 */
async function trocarLinkPorSessao(
  page: Page,
  link: string,
  chave: string,
): Promise<void> {
  const params = new URL(link).searchParams;
  const token = params.get("token");
  const tipo = params.get("type");
  if (!token || !tipo) return;

  const sessao = await page.evaluate(
    async ({ api, token, tipo }) => {
      const resposta = await fetch(`${api}/auth/v1/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token_hash: token, type: tipo }),
      });
      if (!resposta.ok) return null;
      return (await resposta.json()) as Record<string, unknown>;
    },
    { api: apiDoProjeto(), token, tipo },
  );
  if (!sessao) return;

  await page.evaluate(
    ({ nome, valor }) => window.localStorage.setItem(nome, valor),
    { nome: chave, valor: JSON.stringify(sessao) },
  );
}
/**
 * Sessão para a execução na CI: link de uso único da Admin API + troca pelo
 * token no próprio app.
 *
 * A CI não tem a senha do usuário de teste (o secret foi rotacionado e não há
 * cópia), e senha errada é recusada pelo GoTrue. O link é emitido pela chave
 * service_role do projeto e trocado pelo app; o token some da URL no mesmo
 * carregamento.
 *
 * O 2FA continua sendo decidido pelo `getAuthenticatorAssuranceLevel()` da
 * sessão real. Localmente (dev server) o fluxo da tela roda inteiro, porque ali
 * a senha está na mão de quem executa.
 */
export async function semearSessaoDaCi(page: Page) {
  const sessao = await sessaoDaCi();
  await injectSession(page, sessao);
  // Mesma ordem do `abrirSessao`: o token só entra no app na navegação que vem
  // depois do `addInitScript`.
  await page.goto(`${sessao.origem}/`);
  await sairDoLogin(page);
}

/**
 * Sessão da CI em memória, trocada uma vez por processo.
 *
 * Medido em 2026-12-24: o job E2E estourava o teto de 20 min porque cada um dos
 * 21 testes emitia um link novo (`generate_link`) e o trocava subindo o bundle
 * de novo — ~20 s por teste, fora o tempo do próprio teste. O link de uso único
 * do GoTrue só pode ser trocado uma vez, então a troca acontece aqui, uma vez,
 * e os testes seguintes reaproveitam o mesmo par de tokens.
 */
let sessaoProntaEmCache: SessaoDaCi | undefined;

async function sessaoDaCi(): Promise<SessaoDaCi> {
  if (sessaoProntaEmCache) return sessaoProntaEmCache;
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await sessaoPeloLink(page, await linkDeAcesso());
    const origem = new URL(page.url()).origin;
    const ref = new URL(apiDoProjeto()).hostname.split(".")[0];
    const chave = `sb-${ref}-auth-token`;
    const bruto = await page.evaluate(
      (nome) => window.localStorage.getItem(nome),
      chave,
    );
    if (!bruto) throw new Error("o link de acesso não virou sessão");
    sessaoProntaEmCache = {
      origem,
      chave,
      valor: JSON.parse(bruto) as Record<string, unknown>,
    };
    return sessaoProntaEmCache;
  } finally {
    await context.close();
    await browser.close();
  }
}

/** Grava a sessão no storage do app e recarrega para o cliente já nascer logado. */
export async function injectSession(page: Page, sessao: SessaoDaCi) {
  await page.addInitScript(
    ({ chave, valor }) => {
      window.localStorage.setItem(chave, JSON.stringify(valor));
    },
    { chave: sessao.chave, valor: sessao.valor },
  );
}

/** Quem já tem sessão não pode ficar em /auth. */
export async function abrirSessao(page: Page) {
  if (process.env.CI) {
    const sessao = await sessaoDaCi();
    await injectSession(page, sessao);
    // A gravação do token é um `addInitScript`: ele vale para a próxima
    // navegação, não para a página que já está aberta. Sem este `goto` depois
    // do `injectSession`, nada recarregava e o app nunca enxergava a sessão —
    // eram as 66 falhas "login nao saiu de /auth" da CI de 2026-12-25.
    // A ordem anterior (`goto` antes, sem recarga depois) também ficava em
    // `/auth`, porque `sessao.origem` não termina em barra e o app manda quem
    // entra pela raiz para o login.
    await page.goto(`${sessao.origem}/`);
    await sairDoLogin(page);
    return;
  }
  await autenticar(page);
}

export function exigirCredenciais() {
  if (process.env.CI) return; // a CI abre sessao pelo link de acesso (`semearSessaoDaCi`)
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
