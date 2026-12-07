import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Etapa 038 (e 035) do plano de UX: um di?logo aberto mora na URL.
 *
 * Sem isso, salvar exigia fechar o di?logo e o Voltar reabria o formul?rio j?
 * enviado ? e o Voltar do navegador n?o fechava o modal, sa?a da tela.
 *
 * `param = null` fecha; `param = "novo"` (ou outro valor livre) abre. Ao fechar,
 * a entrada ? trocada com `replace`, para o Voltar n?o voltar ao formul?rio.
 */
export function useDialogQueryParam(param: string) {
  const [searchParams, setSearchParams] = useSearchParams();
  const value = searchParams.get(param);

  const setValue = useCallback(
    (next: string | null) => {
      const params = new URLSearchParams(searchParams);
      if (next === null) params.delete(param);
      else params.set(param, next);
      setSearchParams(params, { replace: true });
    },
    [param, searchParams, setSearchParams],
  );

  const open = useCallback((next: string = "1") => setValue(next), [setValue]);
  const close = useCallback(() => setValue(null), [setValue]);

  // `isOpen` derivado nao pode entrar nas deps de um useCallback como boolean
  // solto: o objeto de retorno e recriado a cada render, e isso e proposital ?
  // quem usa nao guarda em memo.
  const isOpen = useMemo(() => value !== null, [value]);

  return { value, isOpen, open, close };
}
