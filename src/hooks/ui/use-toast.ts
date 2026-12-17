import * as React from "react";
import { toast as sonnerToast } from "sonner";

/**
 * Etapa 107 do PLANO_UX_NAVEGACAO_200_ETAPAS: um so sistema de aviso.
 *
 * O app tinha dois `Toaster` montados em `App.tsx` (o antigo e o Sonner) e as
 * telas se dividiam entre eles. Este modulo mantem a assinatura que as telas ja
 * usam (`toast({ title, description, variant, duration, action })`) e entrega
 * tudo no Sonner, que e o unico que continua montado.
 */
export interface ToastAction {
  altText?: string;
  label: string;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

export interface ToastOptions {
  title?: React.ReactNode;
  description?: React.ReactNode;
  variant?: "default" | "destructive" | null;
  duration?: number;
  action?: ToastAction;
}

function entregar(opcoes: ToastOptions) {
  const { title, description, variant, duration, action } = opcoes;
  const candidatos = [title, description].filter((v) => v != null && v !== "");
  const texto = candidatos.length ? String(candidatos[0]) : "";
  const detalhe = title && description ? String(description) : undefined;
  const extra = {
    ...(detalhe ? { description: detalhe } : {}),
    ...(duration ? { duration } : {}),
    ...(action
      ? {
          action: {
            label: action.label,
            onClick: () => action.onClick({} as React.MouseEvent<HTMLButtonElement>),
          },
        }
      : {}),
  };
  const id = variant === "destructive" ? sonnerToast.error(texto, extra) : sonnerToast(texto, extra);
  return {
    id,
    dismiss: () => sonnerToast.dismiss(id),
    update: () => {},
  };
}

/** Compatibilidade: devolve `toast` para as telas que chamam sem destruturar. */
export function useToast() {
  return {
    toast: entregar,
    dismiss: (id?: string) => sonnerToast.dismiss(id),
    toasts: [] as ToastOptions[],
  };
}

export const toast = entregar;
