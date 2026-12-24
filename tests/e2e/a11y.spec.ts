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
}

const TELAS_PRINCIPAIS: TelaAvaliada[] = [
  { rota: "/", ancora: "#main-navigation" },
  { rota: "/coletas", ancora: "#main-content" },
  { rota: "/envios", ancora: "#main-content" },
  { rota: "/transportadoras", ancora: "#main-content" },
  { rota: "/despachos", ancora: "#main-content" },
  { rota: "/cotacao-frete", ancora: "#main-content" },
  { rota: "/rastreamento", ancora: "#main-content" },
  { rota: "/custos", ancora: "#main-content" },
  { rota: "/relatorios", ancora: "#main-content" },
  { rota: "/configuracoes", ancora: "#main-content" },
];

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
 * Fecha o app no tema claro.
 *
 * O axe so avalia o que esta renderizado: com o tema escuro ativo, o contraste
 * medido seria o do escuro e o do claro passaria sem nunca rodar. Medido aqui:
 * o `next-themes` grava a escolha em `localStorage.theme` e o app abre no que
 * ficou da sessao anterior do navegador.
 */
async function usarTemaClaro(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.localStorage.setItem("theme", "light");
  });
}

async function auditar(page: Page, tela: TelaAvaliada) {
  await usarTemaClaro(page);
  await page.goto(tela.rota);
  await expect(page.locator(tela.ancora)).toBeVisible({ timeout: 20_000 });
  // A tela carrega dados por react-query depois do shell; auditar no instante
  // em que o `<main>` aparece mediria o esqueleto, nao a tela.
  await page.waitForLoadState("networkidle");

  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  expect(reprovacoes(violations), `axe reprovou ${tela.rota}`).toEqual([]);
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
    await usarTemaClaro(page);
    await page.goto("/auth");
    await expect(page.locator("#login-email")).toBeVisible({ timeout: 20_000 });
    await page.waitForLoadState("networkidle");

    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(reprovacoes(violations), "axe reprovou /auth").toEqual([]);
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
