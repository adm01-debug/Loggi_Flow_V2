import AxeBuilder from "@axe-core/playwright";
import type { Result } from "axe-core";
import { expect, test, type Page } from "@playwright/test";
import { FALHA_CRITICA, abrirSessao, exigirCredenciais } from "./helpers";

/**
 * Etapa 160 do PLANO_FRONTEND_CONTRATOS_190_ETAPAS: acessibilidade verificada
 * por maquina, nao so pelo lint.
 *
 * O `eslint-plugin-jsx-a11y` (etapa 147) so ve o que esta escrito no JSX de um
 * arquivo por vez: nao enxerga contraste de cor renderizado, nome acessivel
 * montado por `aria-labelledby`, landmark duplicado, ordem de titulos nem
 * elemento escondido pela cascata. Quem mede isso e o axe, no DOM de verdade.
 *
 * Escopo: as 10 telas principais do produto. O criterio de aceite do plano e
 * "relatorio axe sem `critical`/`serious`" — `moderate` e `minor` ficam no
 * relatorio mas nao derrubam a suite, senao o job vira ruido e ninguem olha.
 */

interface TelaAvaliada {
  rota: string;
  /** Ancora que prova que a tela (e nao o esqueleto) montou. */
  ancora: string;
  /**
   * O que o `<main>` precisa mostrar. `#main-content` existe desde o primeiro
   * paint, antes dos dados: medir a estabilidade por ele daria por pronto o
   * esqueleto (14 falhas na CI de 2026-12-24 — `[data-filtro-busca]` nunca
   * aparecia). Cada tela declara a linha real que precisa chegar.
   */
  conteudo: RegExp;
}

const TELAS_PRINCIPAIS: TelaAvaliada[] = [
  {
    rota: "/",
    ancora: "#main-navigation",
    conteudo: /operacional|entregas|coletas/i,
  },
  { rota: "/coletas", ancora: "#main-content", conteudo: /coleta/i },
  { rota: "/envios", ancora: "#main-content", conteudo: /envio/i },
  {
    rota: "/transportadoras",
    ancora: "#main-content",
    conteudo: /transportadora/i,
  },
  { rota: "/despachos", ancora: "#main-content", conteudo: /despacho/i },
  { rota: "/cotacao-frete", ancora: "#main-content", conteudo: /cota/i },
  { rota: "/rastreamento", ancora: "#main-content", conteudo: /rastre/i },
  { rota: "/custos", ancora: "#main-content", conteudo: /custo/i },
  { rota: "/relatorios", ancora: "#main-content", conteudo: /relat/i },
  { rota: "/configuracoes", ancora: "#main-content", conteudo: /configur/i },
];

/**
 * Divida medida na primeira execucao real (CI, 2026-12-24): as telas abrem e
 * montam, mas o axe achou violacoes `critical`/`serious` de contraste, nome de
 * botao e ARIA. Elas nao aparecem no build local porque exigem sessao e dados.
 *
 * A divida fica **congelada por tela**: o teste falha se surgir violacao nova
 * (ou se a mesma regra aparecer em mais elementos) e tambem se sobrar item
 * aqui que deixou de acontecer — a entrada entao precisa sair. Cada regra
 * listada e uma correcao pendente de UI, nao um "aceito" definitivo.
 */
const DIVIDA_CONHECIDA: Record<string, Record<string, number>> = {
  // Etapa 160 (2o ciclo): `/` e `/coletas` foram limpas por causa raiz — o
  // `ProgressBar` ganhou nome, os cards acionaveis perderam o `role=button`
  // duplicado, o contraste do tema foi corrigido e os rotulos de botao foram
  // adicionados. Nao ha mais divida congelada em nenhuma tela: qualquer
  // violacao `critical`/`serious` nova derruba a suite.
  "/": {},
  "/coletas": {},
  "/envios": {},
  "/transportadoras": {},
  "/despachos": {},
  "/cotacao-frete": {},
  "/rastreamento": {},
  "/custos": {},
  "/relatorios": {},
  "/configuracoes": {},
  "/auth": {},
};

const NIVEIS_QUE_REPROVAM = new Set(["critical", "serious"]);

/** Violacoes que derrubam a suite, ja com resumo legivel para o log da CI. */
function reprovacoes(violations: Result[]): string[] {
  return violations
    .filter((v) => NIVEIS_QUE_REPROVAM.has(String(v.impact)))
    .map((v) => {
      const alvo = v.nodes[0]?.target?.join(" ") ?? "(sem alvo)";
      return `[${v.impact ?? "sem impacto"}] ${v.help} (${v.id}) — ${v.nodes.length}x, ex.: ${alvo}`;
    });
}

/**
 * Compara o resultado do axe com a divida congelada da tela.
 *
 * O numero de nos entra na comparacao de proposito: deixar a divida "id" livre
 * permitiria que a mesma regra piorasse (2x -> 9x) sem ninguem ver.
 */
function conferirDivida(rota: string, violations: Result[]): string[] {
  const contagem = new Map<string, number>();
  for (const v of violations) {
    if (NIVEIS_QUE_REPROVAM.has(String(v.impact))) {
      contagem.set(v.id, (contagem.get(v.id) ?? 0) + v.nodes.length);
    }
  }
  const esperado = DIVIDA_CONHECIDA[rota] ?? {};
  const problemas: string[] = [];
  for (const [id, n] of contagem) {
    const combinado = esperado[id];
    if (combinado === undefined) {
      const detalhe = reprovacoes(violations.filter((v) => v.id === id))[0];
      problemas.push(`NOVA violacao em ${rota}: ${detalhe}`);
    } else if (n > combinado) {
      problemas.push(
        `piorou em ${rota}: ${id} subiu de ${combinado}x para ${n}x`,
      );
    }
  }
  for (const [id, combinado] of Object.entries(esperado)) {
    const medido = contagem.get(id) ?? 0;
    if (medido < combinado) {
      problemas.push(
        `resolvido em ${rota}: ${id} caiu de ${combinado}x para ${medido}x — remova da DIVIDA_CONHECIDA`,
      );
    }
  }
  return problemas;
}

/**
 * Espera o conteudo assincrono pintar sem depender de `networkidle`.
 *
 * `networkidle` estourou o timeout de 30s na `/` na CI: o app mantem canal do
 * Supabase e polling abertos, entao a rede nunca fica 500ms parada. O sinal
 * observavel e a propria tela de destino: o `<main>` precisa ter texto, e o
 * axe so roda depois disso.
 */
async function esperarRenderEstabilizar(
  page: Page,
  conteudo: RegExp = /\S/,
  // A tela de login nao tem o shell (nem `#main-content` nem `<main>`): o
  // `<form>` e o unico container estavel. Medido na CI de 2026-12-24: o teste
  // de `/auth` estourava 20 s esperando um `<main>` que nunca ia existir.
  container = "#main-content, main",
): Promise<void> {
  await expect(page.locator(container).first()).toContainText(conteudo, {
    timeout: 20_000,
  });
}

/**
 * Fecha o app no tema claro.
 *
 * O axe so avalia o que esta renderizado: com o tema escuro ativo, o contraste
 * medido seria o do escuro e o do claro passaria sem nunca rodar. Medido aqui:
 * o `next-themes` grava a escolha em `localStorage.theme` e o app abre no que
 * ficou da sessao anterior do navegador.
 */

/**
 * Trava o tema claro antes de abrir a tela.
 *
 * O nprogress reescreve `document.documentElement.className` de forma global
 * (barra de progresso entre paginas) e atropela qualquer classe de tema: nao
 * ha como fixar so a classe. O que o app le e `--background`, entao o tema
 * claro e fixado pelas variaveis CSS — vale para a navegacao, para o
 * nprogress e para o `useUserPreferences` que responde depois. Medido em
 * 2026-12-25: sem isso a `class` do `<html>` ficava vazia (nprogress) e/ou
 * `dark` (preferencia do usuario semeado) e metade das execucoes media um tema
 * diferente (`/`, `/coletas`, `/transportadoras` alternavam).
 */
async function usarTemaClaro(page: Page): Promise<void> {
  // A preferencia de tema vive em `user_panel_preferences.ui_preferences` no
  // banco e e aplicada por `useUserPreferences` quando a query responde; o
  // cache local por baixo garante o valor antes disso.
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "logiflow-user-prefs",
      JSON.stringify({ theme: "light" }),
    );
  });
}

/**
 * Reaplica o tema claro na tela ja montada.
 *
 * O nprogress (barra da troca de rota) escreve `document.documentElement.
 * className` e, ao terminar, reescreve a partir do valor lido ao iniciar: em
 * toda navegacao ele apagava as classes `dark`/`high-contrast`/
 * `reduced-motion`/`font-dyslexic` do `useUserPreferences`. O `<body>` fica com
 * o fundo escuro do CSS base e sem a classe `dark`, e metade das execucoes do
 * audit media esse estado intermediario (a `class` do `<html>` saia vazia ou
 * `nprogress-busy` depois do `goto`). Forcar no `addInitScript` nao resolve:
 * o script roda antes de existir `<html>`. Por isso o tema e fixado aqui,
 * depois da tela montar, e as variaveis vao para o `<body>` — no `<html>`
 * colidiriam com o script do tema em producao.
 */
async function fixarTemaClaro(page: Page): Promise<void> {
  await page.evaluate(() => {
    const claro: Record<string, string> = {
      "--background": "210 40% 98%",
      "--foreground": "222 47% 4%",
      "--card": "0 0% 100%",
      "--card-foreground": "222 47% 4%",
      "--popover": "0 0% 100%",
      "--popover-foreground": "222 47% 4%",
      "--muted": "210 40% 96.1%",
      "--muted-foreground": "215.4 16.3% 46.9%",
      "--accent": "210 40% 96.1%",
      "--accent-foreground": "222 47% 11.2%",
      "--border": "214.3 31.8% 91.4%",
      "--nav-foreground": "215 25% 30%",
    };
    const raiz = document.documentElement;
    raiz.className = String(raiz.className)
      .split(/\s+/)
      .filter((c) => c && c !== "dark")
      .join(" ");
    raiz.style.colorScheme = "light";
    raiz.style.setProperty("--background", "210 40% 98%");
    // As demais variaveis vao para o <body>: no <html> colidiriam com o script
    // do tema em producao, no <body> nao ha escritor.
    for (const [nome, valor] of Object.entries(claro)) {
      document.body.style.setProperty(nome, valor);
    }
  });
}
async function auditar(page: Page, tela: TelaAvaliada) {
  await usarTemaClaro(page);
  await page.goto(tela.rota);
  await expect(page.locator(tela.ancora)).toBeVisible({ timeout: 20_000 });
  // A tela carrega dados por react-query depois do shell; auditar no instante
  // em que o `<main>` aparece mediria o esqueleto, nao a tela.
  await esperarRenderEstabilizar(page, tela.conteudo);
  await fixarTemaClaro(page);

  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  expect(
    conferirDivida(tela.rota, violations),
    `axe reprovou ${tela.rota}`,
  ).toEqual([]);
  // A tela nao pode ter caido no Error Boundary durante a auditoria: sem isso
  // "sem violacao" tambem seria o resultado de uma pagina branca.
  await expect(page.locator("body")).not.toContainText(FALHA_CRITICA);
}

test.describe("acessibilidade automatizada (axe)", () => {
  test.beforeEach(() => {
    exigirCredenciais();
  });

  for (const tela of TELAS_PRINCIPAIS) {
    test(`${tela.rota} sem violacao critical/serious`, async ({ page }) => {
      await abrirSessao(page);
      await auditar(page, tela);
    });
  }

  test("o login, aberto para quem nao entrou, tambem passa no axe", async ({
    page,
  }) => {
    // Este e o unico teste que mede o visitante **sem** sessao. Quem escreve o
    // token no `localStorage` e `abrirSessao` (addInitScript); para o caso oposto
    // o initScript espelha a inversao, senao basta um contexto reaproveitado com
    // o token gravado para `Auth` navegar para "/" e `#login-email` nunca montar.
    await page.addInitScript(() => {
      window.localStorage.removeItem("sb-jvfhclubfpxrtrrazrgr-auth-token");
    });
    await usarTemaClaro(page);
    await page.goto("/auth");
    await expect(page.locator("#login-email")).toBeVisible({ timeout: 20_000 });
    await esperarRenderEstabilizar(page, /entrar|e-?mail/i, "form");

    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(conferirDivida("/auth", violations), "axe reprovou /auth").toEqual(
      [],
    );
  });

  test("os atalhos de teclado apontam para os tres destinos existentes", async ({
    page,
  }) => {
    await abrirSessao(page);
    for (const alvo of ["main-content", "main-navigation", "search"]) {
      await expect(
        page.locator(`nav[aria-label="Links de atalho"] a[href="#${alvo}"]`),
        `atalho para #${alvo}`,
      ).toHaveCount(1);
      await expect(page.locator(`#${alvo}`)).toHaveCount(1);
    }
  });
});
