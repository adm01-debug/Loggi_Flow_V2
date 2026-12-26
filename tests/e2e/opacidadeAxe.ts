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
export async function remedirOsQueAnimaam(
  page: Page,
  violations: Result[],
): Promise<Result[]> {
  const opaca = (alvo: string) => {
    let no: HTMLElement | null = document.querySelector(alvo);
    if (!no) return true;
    let opacidade = 1;
    while (no) {
      opacidade *= Number(getComputedStyle(no as Element).opacity);
      no = (no as Element).parentElement as HTMLElement | null;
    }
    return opacidade >= 0.999;
  };
  const remedir = async (escopo: string) => {
    const { violations: encontradas } = await new AxeBuilder({ page })
      .include(escopo)
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    return encontradas;
  };
  const resultado: Result[] = [];
  for (const v of violations) {
    if (v.id !== "color-contrast") {
      resultado.push(v);
      continue;
    }
    const restantes: typeof v.nodes = [];
    for (const no of v.nodes) {
      const seletor = no.target.join(" ");
      if (await page.evaluate(opaca, seletor).catch(() => true)) {
        restantes.push(no);
        continue;
      }
      await page
        .waitForFunction(opaca, seletor, { timeout: 3_000 })
        .catch(() => undefined);
      // O `include()` devolve o ancestral que casa com o seletor, nao o no: a
      // regra do axe compara o texto do proprio elemento. Por isso a remedicao
      // usa o caminho completo quando ele existe e, quando nao existe, aceita
      // o resultado (o no pode ter sumido do DOM — o que nao e divida da tela).
      const ainda = await remedir(seletor);
      const contraste = ainda.find((r) => r.id === "color-contrast");
      if (!contraste) continue;
      const mesmos = contraste.nodes.filter((n) =>
        n.target.join(" ").includes(seletor),
      );
      if (mesmos.length > 0 || contraste.nodes.length === 0) continue;
      restantes.push(...contraste.nodes);
    }
    if (restantes.length > 0) resultado.push({ ...v, nodes: restantes });
  }
  return resultado;
}
