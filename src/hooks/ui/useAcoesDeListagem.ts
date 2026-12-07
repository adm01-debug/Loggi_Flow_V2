import { useEffect, useRef } from "react";
import { isTypingTarget } from "@/hooks/common/useKeyboardShortcuts";

export interface AcoesDeListagem {
  /** N: abrir o formulario de novo registro da tela. */
  novo?: () => void;
  /** E: exportar o que esta filtrado na tela. */
  exportar?: () => void;
  /** F: levar o foco ao campo de busca/filtro. */
  filtrar?: () => void;
}

/** Campo de busca marcado pelo FilterBar e pelas listagens com busca propria. */
export const ATRIBUTO_FILTRO = "data-filtro-busca";

function focarFiltro() {
  document.querySelector<HTMLInputElement>(`[${ATRIBUTO_FILTRO}]`)?.focus();
}

/**
 * Etapa 145: teclas de trabalho repetitivo na listagem — N (novo), E (exportar)
 * e F (filtro). Fica desligado ao digitar, com dialogo aberto e quando a
 * combinacao tem modificador, para nao roubar tecla de campo nem de atalho.
 *
 * As teclas estao anunciadas em `GLOBAL_SHORTCUTS` (categoria Listagens).
 */
export function useAcoesDeListagem(acoes: AcoesDeListagem) {
  const ref = useRef(acoes);
  // Sempre a versao mais recente das acoes, sem re-registrar o listener.
  useEffect(() => {
    ref.current = acoes;
  });

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      if (isTypingTarget(event.target)) return;
      if (document.querySelector("[role=dialog],[role=alertdialog]")) return;

      let acao: (() => void) | undefined;
      if (event.key === "n") acao = ref.current.novo;
      else if (event.key === "e") acao = ref.current.exportar;
      else if (event.key === "f") acao = ref.current.filtrar ?? focarFiltro;
      if (!acao) return;

      event.preventDefault();
      acao();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
}
