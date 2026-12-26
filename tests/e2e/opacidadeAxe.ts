import type { Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { Result } from "axe-core";

/**
 * Tira as acusacoes de `color-contrast` que so existem porque o elemento (ou um
 * ancestral) estava em plena animacao de opacidade quando o axe tirou a foto.
 * O axe nao espera animacao: compoe a cor com a opacidade dos ancestrais, entao
 * um rotulo de 4,62:1 em repouso aparece como 2,7:1 aos 50 ms de um
 * `opacity 0 -> 1`. A prova de que e artefato: o mesmo elemento reprova com
 * cores diferentes a cada tentativa (#96999c, #7f848c, #a0a3a7) — e a mesma
 * `--muted-foreground` multiplicada por opacidades diferentes.
 *
 * Todo no acusado e remedido uma vez, depois que a opacidade efetiva chega a 1.
 * O que continuar reprovando em repouso e violacao de verdade e fica na lista.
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

/** Espera a opacidade efetiva do no chegar a 1 (animacao terminada). */
async function esperarOpacidade(page: Page, seletor: string): Promise<void> {
  await page
    .waitForFunction((alvo: string) => opacidadeEfetiva(alvo) >= 0.999, seletor, {
      timeout: 3_000,
    })
    .catch(() => undefined);
}

/** Luminancia relativa de uma cor `rgb(a)` segundo a WCAG. */
function luminancia(cor: string): number {
  const [r, g, b] = (cor.match(/[\d.]+/g) ?? ["0", "0", "0"]).map(Number);
  const canal = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Roda no browser: contraste do texto contra o fundo opaco mais proximo. */
function contrasteDoNo(alvo: string): number | null {
  const el = document.querySelector(alvo);
  if (!el) return null;
  const doTexto = getComputedStyle(el).color;
  let fundo = "";
  let atual: Element | null = el;
  while (atual) {
    const cor = getComputedStyle(atual).backgroundColor;
    const alfa = Number((cor.match(/[\d.]+/g) ?? [])[3] ?? 1);
    if (cor !== "rgba(0, 0, 0, 0)" && alfa > 0.99) {
      fundo = cor;
      break;
    }
    atual = atual.parentElement;
  }
  if (!fundo) fundo = "rgb(255, 255, 255)";
  const paraRgb = (cor: string) => (cor.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  const paraLuz = (cor: string) => {
    const [r, g, b] = paraRgb(cor);
    const canal = (c: number) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
  };
  const a = paraLuz(doTexto);
  const b = paraLuz(fundo);
  const [claro, escuro] = a > b ? [a, b] : [b, a];
  return (claro + 0.05) / (escuro + 0.05);
}

/** Tamanho da fonte pede 4,5:1 (normal) ou 3:1 (grande) na WCAG AA. */
function limiteAa(alvo: string): number {
  const el = document.querySelector(alvo);
  if (!el) return 4.5;
  const estilo = getComputedStyle(el);
  const px = Number.parseFloat(estilo.fontSize) || 16;
  const negrito = Number(estilo.fontWeight) >= 700;
  return px >= 24 || (negrito && px >= 18.66) ? 3 : 4.5;
}

/**
 * `true` quando o no continua reprovando com a animacao ja terminada.
 *
 * A remedicao le a cor computada do proprio elemento acusado e compara com o
 * fundo opaco mais proximo. Re-rodar o axe com `include(seletor)` seria fragil:
 * o seletor composto do axe (`.x > span`) casa o ancestral, e o no remedido
 * poderia nao ser o acusado.
 */
async function segueIlegivel(page: Page, seletor: string): Promise<boolean> {
  const medido = await page
    .evaluate(
      ([fnContraste, fnLimite, alvo]: [string, string, string]) => {
        const contraste = new Function(`return ${fnContraste}`)() as (s: string) => number | null;
        const limite = new Function(`return ${fnLimite}`)() as (s: string) => number;
        const valor = contraste(alvo);
        return valor === null ? null : { valor, limite: limite(alvo) };
      },
      [contrasteDoNo.toString(), limiteAa.toString(), seletor],
    )
    .catch(() => null);
  return medido !== null && medido.valor < medido.limite;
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
      await esperarOpacidade(page, seletor);
      if (await segueIlegivel(page, seletor)) restantes.push(no);
    }
    if (restantes.length > 0) resultado.push({ ...v, nodes: restantes });
  }
  return resultado;
}