/**
 * Etapa 125 do PLANO_UX_NAVEGACAO_200_ETAPAS: atualizar o app nunca pode
 * derrubar um formulario aberto. Enquanto houver algo em edicao (dialogo com
 * dados, um campo em foco) ou uma acao em curso, a atualizacao espera.
 */

const MARCA_EDICAO = "data-em-edicao";
const edicoesAbertas = new WeakMap<Element, number>();

/** Chave da contagem de usos do app (etapa 126: convite para instalar). */
export const CHAVE_USOS = "loggi:usos";
export const CHAVE_CONVITE_ESPECIAL = "loggi:convite-instalar-dispensado";

/** Registra uma visita/uso do app e devolve quantas ja foram. */
export function registrarUso(): number {
  if (typeof localStorage === "undefined") return 0;
  const atual =
    Number.parseInt(localStorage.getItem(CHAVE_USOS) ?? "0", 10) || 0;
  const total = atual + 1;
  try {
    localStorage.setItem(CHAVE_USOS, String(total));
  } catch {
    return total;
  }
  return total;
}

export function usosDoApp(): number {
  if (typeof localStorage === "undefined") return 0;
  return Number.parseInt(localStorage.getItem(CHAVE_USOS) ?? "0", 10) || 0;
}

/**
 * Verdadeiro quando algum formulario/dialogo esta aberto ou o usuario esta
 * digitando — o mesmo sinal que a guarda de formulario sujo (etapa 076) usa.
 */
export function haTrabalhoEmAndamento(doc: Document = document): boolean {
  if (doc.querySelector(`[${MARCA_EDICAO}="true"]`)) return true;
  if (doc.querySelector('[role="dialog"][data-state="open"]')) return true;
  const alvo = doc.activeElement;
  if (!alvo) return false;
  const tag = alvo.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    (alvo as HTMLElement).isContentEditable
  );
}

/**
 * Marca/desmarca o inicio de uma edicao para a regra acima. Conta referencias:
 * a marca so sai quando a ultima edicao aberta for encerrada.
 */
export function marcarEdicao(
  ativa: boolean,
  raiz: Element | null = document.body,
) {
  if (!raiz) return;
  const total = Math.max(0, (edicoesAbertas.get(raiz) ?? 0) + (ativa ? 1 : -1));
  edicoesAbertas.set(raiz, total);
  if (total > 0) raiz.setAttribute(MARCA_EDICAO, "true");
  else raiz.removeAttribute(MARCA_EDICAO);
  return undefined;
}
