import { useCallback } from "react";
import {
  gatilhoDaSecao,
  irParaPonta,
  moverFocoNoMenu,
  secaoDoItem,
} from "@/lib/menuTeclado";

interface Opcoes {
  /** Fecha a secao aberta do menu. */
  fecharSecao: (secaoId: string) => void;
}

/**
 * Etapa 139: teclado no menu lateral. Devolve o `onKeyDown` que o `<nav>`
 * usa — a logica pura mora em `src/lib/menuTeclado.ts`.
 */
export function useMenuTeclado({ fecharSecao }: Opcoes) {
  return useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      const menu = event.currentTarget;
      const alvo = event.target as HTMLElement | null;

      switch (event.key) {
        case "ArrowDown":
        case "ArrowUp": {
          if (moverFocoNoMenu(menu, alvo, event.key === "ArrowDown" ? 1 : -1)) {
            event.preventDefault();
          }
          break;
        }
        case "Home":
        case "End": {
          if (irParaPonta(menu, event.key === "End")) event.preventDefault();
          break;
        }
        case "Escape": {
          const secaoId = secaoDoItem(alvo);
          if (!secaoId) break;
          event.preventDefault();
          fecharSecao(secaoId);
          gatilhoDaSecao(menu, secaoId)?.focus();
          break;
        }
        default:
          break;
      }
    },
    [fecharSecao],
  );
}
