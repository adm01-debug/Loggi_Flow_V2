import { useCallback } from "react";
import { useUrlState } from "./useUrlState";

/**
 * Etapa 175 do plano de UX: a aba da tela mora no endereco (`?tab=`).
 *
 * So aceita valor da lista de abas conhecidas: link editado a mao cai na aba
 * padrao em vez de abrir uma tela sem conteudo. Aba igual a padrao sai do
 * endereco (regra da etapa 169), entao o caminho puro abre a primeira aba.
 */
export function useTabNaUrl<T extends string>(
  abas: readonly T[],
  padrao: T,
  chave = "tab",
): readonly [T, (aba: T) => void] {
  const [aba, gravar] = useUrlState(chave, padrao);

  const atual = (abas as readonly string[]).includes(aba) ? (aba as T) : padrao;

  const definir = useCallback(
    (proxima: T) => {
      gravar(proxima);
    },
    [gravar],
  );

  return [atual, definir] as const;
}

export default useTabNaUrl;
