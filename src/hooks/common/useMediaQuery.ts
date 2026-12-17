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

/**
 * Etapa 149 do PLANO_UX_NAVEGACAO_200_ETAPAS: os cortes sao os do Tailwind
 * (`md` = 768px, `lg` = 1024px), para a tela que se comporta como celular ser
 * exatamente a mesma que recebe as classes `max-md`/`md:`. Antes havia um
 * segundo `useIsMobile` em `hooks/ui/use-mobile.tsx` com outro limite e as
 * telas discordavam entre si (o de 768px tratava o proprio 768 como celular).
 */
export const CONSULTA_CELULAR = "(max-width: 767px)";
export const CONSULTA_TABLET = "(min-width: 768px) and (max-width: 1023px)";
export const CONSULTA_DESKTOP = "(min-width: 1024px)";

export function useIsMobile(): boolean {
  return useMediaQuery(CONSULTA_CELULAR);
}

export function useIsTablet(): boolean {
  return useMediaQuery(CONSULTA_TABLET);
}

export function useIsDesktop(): boolean {
  return useMediaQuery(CONSULTA_DESKTOP);
}

export function usePrefersDarkMode(): boolean {
  return useMediaQuery("(prefers-color-scheme: dark)");
}

export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
