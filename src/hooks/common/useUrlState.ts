import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

export interface UrlStateOptions {
  /**
   * `push` (padrao) cria um registro no historico a cada mudanca; `replace`
   * troca o registro atual. Busca digitada usa `replace` para o Voltar nao
   * percorrer cada tecla; filtro, aba e pagina usam `push`.
   */
  modo?: "push" | "replace";
}

/**
 * Etapa 170 do plano de UX: um valor da tela mora na URL.
 *
 * Le o parametro com o padrao quando ele falta e grava sem recarregar a tela.
 * Valor igual ao padrao sai da URL, entao o endereco sem filtro e o caminho
 * puro. Ver a regra completa na etapa 169 do plano.
 */
export function useUrlState(
  chave: string,
  padrao: string,
  opcoes: UrlStateOptions = {},
) {
  const [searchParams, setSearchParams] = useSearchParams();
  const valor = searchParams.get(chave) ?? padrao;
  const modo = opcoes.modo ?? "push";

  const definir = useCallback(
    (proximo: string | null) => {
      // Forma funcional: o parametro de entrada e o estado mais recente que o
      // roteador conhece, nao o snapshot deste render.
      setSearchParams(
        (anterior) => {
          const params = new URLSearchParams(anterior);
          if (proximo === null || proximo === padrao) params.delete(chave);
          else params.set(chave, proximo);
          return params;
        },
        { replace: modo === "replace" },
      );
    },
    [chave, padrao, modo, setSearchParams],
  );

  return [valor, definir] as const;
}
