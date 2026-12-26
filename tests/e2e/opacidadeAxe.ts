import type { Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { Result } from "axe-core";

/**
 * Tira as acusacoes de `color-contrast` que so existem porque o elemento (ou um
 * ancestral) esta em plena animacao de opacidade. O axe nao espera animacao:
 * mede o instante da foto e compoe a cor com a opacidade dos ancestrais — um
 * rotulo de 7:1 em repouso aparece como 1,6:1 aos 50 ms de um `opacity 0 -> 1`.
 * Cada no acusado e remedido so depois que a opacidade efetiva chega a 1; o que
 * continuar reprovando ali e violacao de verdade e fica na lista.
 */

/** Produto das opacidades do elemento e de todos os ancestrais. */
function opacidadeEfetiva(alvo: string): number {
  let atual: Element | null = document.querySelector(alvo);
  let opacidade = 1;
  while (atual) {
    opacidade *= Number(getComputedStyle(atual).opacity);
    atual = atual.parentElement;
  }
  return opacidade;
}

/** Roda o axe so dentro de um seletor e devolve as `color-contrast` achadas. */
async function contrasteEm(page: Page, escopo: string) {
  const { violations } = await new AxeBuilder({ page })
    .include(escopo)
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return violations.find((v) => v.id === "color-contrast")?.nodes ?? [];
}

/**
 * `true` quando o no continua reprovando depois de a animacao acabar.
 *
 * O `include()` do axe devolve o ancestral que casa com o seletor, nao o no: a
 * regra compara o texto do proprio elemento. So conta como divida se o no
 * remedido for o mesmo que foi acusado; se ele sumiu do DOM, nao ha o que tirar.
 */
async function segueIlegivel(page: Page, seletor: string): Promise<boolean> {
  const nos = await contrasteEm(page, seletor);
  return nos.some((n) => n.target.join(" ").includes(seletor));
}

export async function remedirOsQueAnimaam(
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
      const parada = await page
        .evaluate(opacidadeEfetiva, seletor)
        .catch(() => 1);
      if (parada >= 0.999) {
        restantes.push(no);
        continue;
      }
      await page
        .waitForFunction(
          (alvo: string) => opacidadeEfetiva(alvo) >= 0.999,
          seletor,
          {
            timeout: 3_000,
          },
        )
        .catch(() => undefined);
      if (await segueIlegivel(page, seletor)) restantes.push(no);
    }
    if (restantes.length > 0) resultado.push({ ...v, nodes: restantes });
  }
  return resultado;
}
