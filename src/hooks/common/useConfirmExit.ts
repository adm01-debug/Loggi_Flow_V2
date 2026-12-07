import { useCallback, useEffect, useRef } from "react";
import { useBlocker } from "react-router-dom";
import { useConfirm } from "@/components/common/ConfirmProvider";

/**
 * Protege uma tela com formulário sujo: F5/fechar aba usa o diálogo nativo do
 * navegador e a navegação interna (menu, barra inferior, Voltar) passa pelo
 * ConfirmProvider, sem `window.confirm`.
 *
 * Funciona com `BrowserRouter` normalmente (não depende de roteador de dados);
 * em `MemoryRouter` o bloqueio é desligado e só o `beforeunload` fica ativo.
 */
export function useConfirmExit(
  isDirty: boolean,
  message: string = "Você tem alterações não salvas. Deseja realmente sair?",
) {
  const { confirm } = useConfirm();
  const liberado = useRef(false);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = message;
      return message;
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, message]);

  const deveBloquear = useCallback(() => isDirty && !liberado.current, [isDirty]);
  const { state, proceed, reset } = useBlocker(deveBloquear);
  const blocked = state === "blocked";

  useEffect(() => {
    if (!blocked) return;
    confirm({
      title: "Sair sem salvar?",
      description: message,
      confirmText: "Sair sem salvar",
      cancelText: "Continuar editando",
      type: "warning",
      onConfirm: () => {
        liberado.current = true;
        proceed();
      },
      onCancel: () => reset(),
    });
  }, [blocked, proceed, reset, confirm, message]);
}
