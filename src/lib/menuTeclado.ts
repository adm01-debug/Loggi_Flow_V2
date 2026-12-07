/**
 * Etapa 139 do PLANO_UX_NAVEGACAO_200_ETAPAS: o menu funciona sem mouse.
 *
 * As setas percorrem os itens na ordem em que aparecem, Home/End vao ao
 * primeiro e ao ultimo, Enter abre o item focado (o link ja faz isso sozinho)
 * e Esc fecha a secao aberta devolvendo o foco ao gatilho — sem que o foco
 * escape para o conteudo no meio da lista.
 */

const SELETOR_ITEM = "a[href], button:not([disabled])";

/** Itens alcancaveis por teclado dentro do menu, na ordem do DOM. */
export function itensDoMenu(menu: HTMLElement): HTMLElement[] {
  return Array.from(menu.querySelectorAll<HTMLElement>(SELETOR_ITEM));
}

/**
 * Move o foco para o vizinho de `atual` e devolve `true` quando moveu.
 * `passo` negativo sobe, positivo desce; os extremos param no limite.
 */
export function moverFocoNoMenu(
  menu: HTMLElement,
  atual: HTMLElement | null,
  passo: number,
): boolean {
  const itens = itensDoMenu(menu);
  if (itens.length === 0) return false;
  const indice = atual ? itens.indexOf(atual) : -1;
  let destino = indice + passo;
  if (indice === -1) destino = passo > 0 ? 0 : itens.length - 1;
  const alvo = itens[Math.min(Math.max(destino, 0), itens.length - 1)];
  if (!alvo || alvo === atual) return false;
  alvo.focus();
  return true;
}

/** Primeiro ou ultimo item do menu (Home/End). */
export function irParaPonta(menu: HTMLElement, fim: boolean): boolean {
  const itens = itensDoMenu(menu);
  const alvo = fim ? itens[itens.length - 1] : itens[0];
  if (!alvo) return false;
  alvo.focus();
  return true;
}

/**
 * Secao dona do elemento focado. Cada `Collapsible` do menu carrega
 * `data-secao-id` e cada gatilho `data-gatilho-secao` com o mesmo id.
 */
export function secaoDoItem(alvo: EventTarget | null): string | null {
  if (!(alvo instanceof HTMLElement)) return null;
  return alvo.closest<HTMLElement>("[data-secao-id]")?.dataset.secaoId ?? null;
}

/** Gatilho da secao, para devolver o foco depois de fechar. */
export function gatilhoDaSecao(
  menu: HTMLElement,
  secaoId: string,
): HTMLElement | null {
  return menu.querySelector<HTMLElement>(
    `[data-gatilho-secao="${secaoId}"]`,
  );
}
