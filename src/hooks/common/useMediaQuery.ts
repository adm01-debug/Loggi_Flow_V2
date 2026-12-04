import { useCallback, useSyncExternalStore } from "react";

const consultaAtual = (query: string) =>
  typeof window === "undefined" ? false : window.matchMedia(query).matches;

/**
 * O valor inicial já vem do `matchMedia`, e não de um `useState(false)` corrigido
 * dentro do efeito: assim o primeiro render não pisca o layout errado (desktop em
 * tela de celular) nem chama `setState` dentro do efeito. `subscribe` cuida de
 * mudanças de viewport e de re-assinar quando `query` muda.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (notificar: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", notificar);
      return () => media.removeEventListener("change", notificar);
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => consultaAtual(query),
    () => false,
  );
}

export function useIsMobile(): boolean {
  return useMediaQuery("(max-width: 768px)");
}

export function useIsTablet(): boolean {
  return useMediaQuery("(min-width: 769px) and (max-width: 1024px)");
}

export function useIsDesktop(): boolean {
  return useMediaQuery("(min-width: 1025px)");
}

export function usePrefersDarkMode(): boolean {
  return useMediaQuery("(prefers-color-scheme: dark)");
}

export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
