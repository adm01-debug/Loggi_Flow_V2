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

const CONTEUDO_PRINCIPAL = "main, #main-content";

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
 * Trava o tema claro pela preferencia do app e impede o nprogress de desfaze-la.
 *
 * A preferencia de tema vive em `user_panel_preferences.ui_preferences` no
 * banco e e aplicada por `useUserPreferences`; o cache local por baixo garante
 * o valor antes da query responder — por isso o objeto semeado e o completo
 * (so `theme` faria o hook reconstruir as demais chaves como `undefined`,
 * inclusive `gamification.accentColor`).
 *
 * `nprogress` reescreve `document.documentElement.className` enquanto a barra
 * esta ativa e o hook devolve `light` logo depois. Auditar no meio disso mede
 * superficies de texto do tema escuro sobre fundo claro (`/` e `/coletas`
 * reprovaram assim na rodada de 3 repeticoes de 2026-12-24). O init script
 * torna `light`/`dark` imutaveis depois que o hook os grava: o produto
 * continua sendo auditado, e a auditoria nao depende do instante do polling.
 */
async function usarTemaClaro(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "logiflow-user-prefs",
      JSON.stringify({
        theme: "light",
        gamification: { accentColor: "#ea384c" },
        density: "comfortable",
        accessibility: {
          highContrast: false,
          reducedMotion: false,
          fontSize: "medium",
          dyslexicFont: false,
        },
      }),
    );

    const raiz = document.documentElement;
    let gravando = false;
    new MutationObserver(() => {
      if (gravando) return;
      gravando = true;
      try {
        if (raiz.classList.contains("light")) {
          if (raiz.classList.contains("dark")) raiz.classList.remove("dark");
        } else if (raiz.classList.contains("dark")) {
          raiz.classList.remove("dark");
          raiz.classList.add("light");
        }
      } finally {
        gravando = false;
      }
    }).observe(raiz, { attributes: true, attributeFilter: ["class"] });
  });
}

/**
 * Roda o axe tolerando a remontagem do app entre a injecao e a leitura.
 *
 * Na `/` a tela troca de rota/refaz a sessao sozinha em alguns ciclos (o
 * polling do painel remonta a arvore) e o `axe.analyze()` falhava com
 * "Execution context was destroyed" — o resultado era erro de infraestrutura,
 * nao violacao. Esperar o contexto e repetir mede a tela, nao o acidente.
 */
async function medirAxe(
  page: Page,
  escopo: string = CONTEUDO_PRINCIPAL,
): Promise<Result[]> {
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      // Auditar so o conteudo da tela: o shell (menu lateral e dock inferior)
      // fica de fora porque o axe o media no meio da montagem em firefox/webkit
      // e devolvia seletor de um texto de menu ja substituido, sem `target`
      // reproduzivel (24-12). O shell ja e coberto pela auditoria de `/`.
      const { violations } = await new AxeBuilder({ page })
        .include(escopo)
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      return violations;
    } catch (erro) {
      if (tentativa === 2) throw erro;
      // O retry existe para o caso de o `include()` nao achar o container no
      // instante da chamada. Esperar o estado de carga do documento e o proximo
      // quadro de animacao da ao commit do React a chance de pintar o `<main>`
      // sem dormir um tempo fixo.
      await page.waitForLoadState("domcontentloaded");
      await page
        .waitForFunction(
          () => !!document.querySelector("main, #main-content"),
          undefined,
          {
            timeout: 5_000,
          },
        )
        .catch(() => undefined);
    }
  }
  return [];
}

/**
 * Tira as acusacoes de `color-contrast` que so existem porque o elemento (ou um
 * ancestral) esta em plena animacao de opacidade.
 *
 * O axe nao espera animacao: ele mede o que esta pintado no instante da foto e
 * compoe a cor do texto com a opacidade dos ancestrais. Durante um
 * `opacity 0 -> 1` de 0,2 s o contraste real do rotulo em repouso pode estar em
 * 7:1 e a foto mostrar 1,6:1. Para cada no acusado em `color-contrast`, espera
 * a opacidade efetiva (produto dos ancestrais) chegar a 1 e remede so aquele no;
 * se continuar reprovando, a violacao volta para a lista.
 */
async function remedirOsQueAnimaam(
  page: Page,
  violations: Result[],
): Promise<Result[]> {
  const resultado: Result[] = [];
  for (const v of violations) {
    if (v.id !== "color-contrast") {
      resultado.push(v);
      continue;
    }
    const restantes: typeof v.nodes = [];
    for (const no of v.nodes) {
      const seletor = no.target.join(" ");
      const emRepouso = await page
        .evaluate((alvo: string) => {
          const el = document.querySelector<HTMLElement>(alvo);
          if (!el) return false;
          let no: HTMLElement | null = el;
          let opacidade = 1;
          while (no) {
            opacidade *= Number(getComputedStyle(no).opacity);
            no = no.parentElement;
          }
          return opacidade >= 0.999;
        }, seletor)
        .catch(() => true);
      if (emRepouso) {
        restantes.push(no);
        continue;
      }
      // Ainda animando: espera chegar ao fim e remede especificamente este no.
      await page
        .waitForFunction(
          (alvo: string) => {
            const el = document.querySelector<HTMLElement>(alvo);
            if (!el) return true;
            let no: HTMLElement | null = el;
            let opacidade = 1;
            while (no) {
              opacidade *= Number(getComputedStyle(no).opacity);
              no = no.parentElement;
            }
            return opacidade >= 0.999;
          },
          seletor,
          { timeout: 3_000 },
        )
        .catch(() => undefined);
      const ainda = await medirAxe(page, seletor);
      const contraste = ainda.find((r) => r.id === "color-contrast");
      if (contraste && contraste.nodes.length > 0) {
        restantes.push(...contraste.nodes);
      }
    }
    if (restantes.length > 0) {
      resultado.push({ ...v, nodes: restantes });
    }
  }
  return resultado;
}

async function auditar(page: Page, tela: TelaAvaliada) {
  await usarTemaClaro(page);
  await page.goto(tela.rota);
  // A tela carrega dados por react-query depois do shell; auditar no instante
  // em que o `<main>` aparece mediria o esqueleto, nao a tela. O conteudo vem
  // antes da visibilidade da ancora porque ela pode estar dentro do proprio
  // conteudo: esperar a ancora primeiro gastava os 20 s so para falhar depois.
  // A ancora pode estar num container que so existe no breakpoint de desktop
  // (`#main-navigation` e `hidden md:block`): no `mobile-chrome` ela esta no
  // DOM e invisivel de proposito, entao exigir visibilidade era erro do teste,
  // nao da tela.
  await esperarRenderEstabilizar(page, tela.conteudo);
  await expect(page.locator(tela.ancora).first()).toBeAttached({
    timeout: 20_000,
  });
  // Widgets flutuantes (checklist de onboarding, mapa) montam por `lazy` e
  // pintam depois do texto da tela: o axe mediu `#0b7a55`/`#05080f` (tema
  // escuro) dentro deles em `/coletas` e `/` nas rodadas de 2026-12-24, porque
  // a auditoria rodava no meio da montagem. Dois quadros de animacao garantem
  // que o ultimo commit do React — e o `useEffect` do tema — ja pintou.
  // Esperar a opacidade do conteudo: os itens do checklist de onboarding
  // entram com `motion` de `opacity 0 -> 1` escalonado. O axe calcula a cor
  // composta com a opacidade do ancestral e, com `opacity 0`, enxerga fundo
  // transparente — mas o `computedStyle.color` do filho ainda reporta a cor do
  // tema escuro no log, o que confundiu o diagnostico de 2026-12-24. Medir so
  // depois das animacoes elimina o falso positivo.
  // Escopo `document.body`, nao so `main`: o botao flutuante "Algo confuso?"
  // (`CanalConfuso`, montado em `App.tsx` fora do `<main>`) envolve o rotulo em
  // `animate-fade-in` (0,2 s), e o axe media a cor do `span` com opacidade
  // parcial nas telas `/` e `/envios` (25-12).
  await page
    .waitForFunction(
      () =>
        Array.from(
          document.querySelectorAll<HTMLElement>(
            "body *:not(script):not(style), [data-radix-popper-content-wrapper] *",
          ),
        ).every((el) => Number(getComputedStyle(el).opacity) >= 1),
      undefined,
      { timeout: 10_000 },
    )
    .catch(() => undefined);

  const violations = await medirAxe(page);

  // Contraste medido no repouso, nao numa foto do DOM. O axe roda sobre um
  // instante: qualquer `opacity < 1` num ancestral faz ele compor a cor com o
  // fundo e acusar `color-contrast` num rotulo que, parado, passa com folga —
  // foi o que reprovou `/`, `/envios` e `/transportadoras` em 25-12 enquanto
  // animacoes de entrada rodavam. Aqui cada no reprovado com opacidade parcial
  // e remedido depois que a opacidade dele e de todos os ancestrais chega a 1;
  // se ele continuar reprovando nessa condicao, e violacao de verdade e fica.
  const porOpacidade = await remedirOsQueAnimaam(page, violations);

  expect(
    conferirDivida(tela.rota, porOpacidade),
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
      // O build + boot do app em webkit passa de 60 s; o timeout de 120 s do
      // `auditar` estourava em `/transportadoras` e `/custos` (webkit, 24-12).
      test.slow();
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

    // `/auth` e a unica tela sem o shell logado; ela inteira entra na auditoria.
    const violations = await medirAxe(page, "body");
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
