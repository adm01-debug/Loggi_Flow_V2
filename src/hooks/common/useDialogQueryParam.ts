import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Etapa 038 (e 035) do plano de UX: um diálogo aberto mora na URL.
 *
 * Sem isso, salvar exigia fechar o diálogo e o Voltar reabria o formulário já
 * enviado — e o Voltar do navegador não fechava o modal, saía da tela.
 *
 * `param = null` fecha; `param = "novo"` (ou outro valor livre) abre. Abrir
 * empilha uma entrada no histórico (o Voltar fecha o modal e fica na tela);
 * fechar troca a entrada com `replace`, para o Voltar não voltar ao formulário.
 */
export function useDialogQueryParam(param: string) {
  const [searchParams, setSearchParams] = useSearchParams();
  const value = searchParams.get(param);

  const setValue = useCallback(
    (next: string | null, opcoes: { replace: boolean }) => {
      const params = new URLSearchParams(searchParams);
      if (next === null) params.delete(param);
      else params.set(param, next);
      setSearchParams(params, { replace: opcoes.replace });
    },
    [param, searchParams, setSearchParams],
  );

  // Etapa 035: abrir empilha uma entrada no historico para o Voltar do
  // navegador fechar o dialogo em vez de sair da tela; fechar troca a entrada
  // (`replace`), para o Voltar nao reabrir o formulario ja fechado.
  const open = useCallback(
    (next: string = "1") => {
      if (value === next) return;
      setValue(next, { replace: false });
    },
    [setValue, value],
  );

  const close = useCallback(() => {
    if (value === null) return;
    setValue(null, { replace: true });
  }, [setValue, value]);

  // `isOpen` derivado nao pode entrar nas deps de um useCallback como boolean
  // solto: o objeto de retorno e recriado a cada render, e isso e proposital —
  // quem usa nao guarda em memo.
  const isOpen = useMemo(() => value !== null, [value]);

  return { value, isOpen, open, close };
}
