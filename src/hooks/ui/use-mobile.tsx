import * as React from "react";

const MOBILE_BREAKPOINT = 768;

// Derivado do `matchMedia` a cada render: sem `useState` corrigido dentro de efeito,
// e sem piscar o layout de desktop no primeiro render de um celular.
export function useIsMobile() {
  const subscribe = React.useCallback((notificar: () => void) => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    mql.addEventListener("change", notificar);
    return () => mql.removeEventListener("change", notificar);
  }, []);

  return React.useSyncExternalStore(
    subscribe,
    () =>
      typeof window !== "undefined" &&
      window.innerWidth < MOBILE_BREAKPOINT,
    () => false,
  );
}
