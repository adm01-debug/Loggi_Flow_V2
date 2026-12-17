import { useCallback } from "react";

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  type?: "danger" | "warning" | "info" | "success" | "critical";
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
}
type ConfirmFn = (opts: ConfirmOptions) => void;

/**
 * Guarda para Dialog em formulario (etapa 076): Esc e clique no fundo so fecham
 * depois de confirmar quando ha dados preenchidos. Em modal de leitura a
 * confirmacao nao aparece e o fechamento e imediato.
 */
export function useDirtyDialogGuard(options: {
  isDirty: boolean;
  confirm: ConfirmFn;
  onConfirmClose: () => void;
}) {
  const { isDirty, confirm, onConfirmClose } = options;

  const fechar = useCallback(() => onConfirmClose(), [onConfirmClose]);

  const confirmarDescarte = useCallback(() => {
    confirm({
      title: "Descartar o que foi digitado?",
      description:
        "Este formulário tem dados que ainda não foram salvos. Se sair agora, o preenchimento é perdido.",
      confirmText: "Descartar",
      cancelText: "Continuar editando",
      type: "warning",
      onConfirm: fechar,
    });
  }, [confirm, fechar]);

  const onEscapeKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!isDirty) return;
      event.preventDefault();
      confirmarDescarte();
    },
    [isDirty, confirmarDescarte],
  ) as (event: Event | KeyboardEvent) => void;

  const onInteractOutside = useCallback(
    (event: Event) => {
      if (!isDirty) return;
      event.preventDefault();
      confirmarDescarte();
    },
    [isDirty, confirmarDescarte],
  );

  return {
    onEscapeKeyDown,
    onInteractOutside,
    onPointerDownOutside: onInteractOutside,
  };
}
