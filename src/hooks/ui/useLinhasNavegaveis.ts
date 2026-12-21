import { useCallback } from "react";
import type { KeyboardEvent } from "react";

/** Marca a linha para o hook achar as irmas sem depender da ordem do array. */
export const ATRIBUTO_LINHA = "data-linha-navegavel";

export interface OpcoesLinha {
  /** Enter: abrir o registro (detalhe, edicao). */
  onAbrir?: () => void;
  /** Espaco: marcar/desmarcar a linha na fila. */
  onSelecionar?: () => void;
}

/**
 * Etapa 144: transforma uma tabela em fila operavel pelo teclado.
 *
 * Setas cima/baixo percorrem as linhas, Home/End vao as pontas, Enter abre o
 * registro e Espaco marca a linha — sem mouse. A navegacao busca as linhas no
 * DOM (`[data-linha-navegavel]` dentro da tabela ou da lista de cartoes), entao
 * funciona com paginacao e filtro sem precisar passar o array de dados.
 *
 * Etapa 150: no celular a mesma lista e de cartoes (`<ul data-lista-navegavel>`),
 * e as setas continuam valendo — o contêiner das linhas nao e mais so `table`.
 *
 * So age quando a propria linha esta em foco: tecla dentro de um botao ou
 * checkbox da linha continua sendo do botao.
 */
export function useLinhasNavegaveis() {
  const propsLinha = useCallback((opcoes: OpcoesLinha = {}) => {
    const onKeyDown = (event: KeyboardEvent<HTMLTableRowElement>) => {
      if (event.target !== event.currentTarget) return;
      const linhas = Array.from(
        event.currentTarget
          .closest("table, [data-lista-navegavel]")
          ?.querySelectorAll<HTMLElement>(`[${ATRIBUTO_LINHA}]`) ?? [],
      );
      if (linhas.length === 0) return;
      const atual = linhas.indexOf(event.currentTarget);

      let destino: HTMLElement | undefined;
      if (event.key === "ArrowDown") destino = linhas[atual + 1];
      else if (event.key === "ArrowUp") destino = linhas[atual - 1];
      else if (event.key === "Home") destino = linhas[0];
      else if (event.key === "End") destino = linhas[linhas.length - 1];
      else if (event.key === "Enter") {
        if (!opcoes.onAbrir) return;
        event.preventDefault();
        opcoes.onAbrir();
        return;
      } else if (event.key === " ") {
        if (!opcoes.onSelecionar) return;
        event.preventDefault();
        opcoes.onSelecionar();
        return;
      }

      if (!destino) return;
      event.preventDefault();
      destino.focus();
    };

    return {
      role: "button",
      tabIndex: 0,
      [ATRIBUTO_LINHA]: true,
      onKeyDown,
    };
  }, []);

  return { propsLinha };
}
