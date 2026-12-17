import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useNavigationHistory } from "@/hooks/common/useNavigationHistory";

// Etapa 053: por sessao do navegador, nao por modulo - sobrevive a recarga e nao
// vaza posicao entre abas/usuario diferente (SessionStorage zera ao fechar a aba).
const STORAGE_KEY = "loggi:scroll-positions";
const scrollPositions = new Map<string, number>(
  (() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as [string, number][]) : [];
    } catch {
      return [];
    }
  })(),
);

/** Etapa 122: grava uma posicao sem depender da ordem de carregamento. */
// eslint-disable-next-line react-refresh/only-export-components
export function registrarPosicao(caminho: string, posicao: number) {
  scrollPositions.set(caminho, posicao);
  persistScrollPositions();
}

/** Etapa 122: posicao salva para o caminho (undefined = tela ainda nao visitada). */
// eslint-disable-next-line react-refresh/only-export-components
export function posicaoSalva(caminho: string): number | undefined {
  return scrollPositions.get(caminho);
}

function persistScrollPositions() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...scrollPositions]));
  } catch {
    // storage cheio ou bloqueado: a restauracao continua so em memoria
  }
}

export function ScrollRestoration() {
  const location = useLocation();
  const { direction } = useNavigationHistory();
  const prevPathRef = useRef(location.pathname);

  // Etapa 122: a posicao de uma tela so volta quando o usuario VOLTA para ela.
  // Antes, abrir a tela pelo menu de novo caia no meio da lista de antes.
  const deveRetomar = direction === "back";

  useEffect(() => {
    const mainContent = document.getElementById("main-content");
    if (!mainContent) return;

    // Save scroll position of previous route
    const prevPath = prevPathRef.current;
    if (prevPath !== location.pathname) {
      scrollPositions.set(prevPath, mainContent.scrollTop);
      persistScrollPositions();
    }

    // Restore scroll position or scroll to top
    const savedPosition = deveRetomar
      ? scrollPositions.get(location.pathname)
      : undefined;
    if (savedPosition !== undefined) {
      requestAnimationFrame(() => {
        mainContent.scrollTo({ top: savedPosition, behavior: "instant" });
      });
    } else {
      mainContent.scrollTo({ top: 0, behavior: "instant" });
    }

    // Etapa 121: a tela entra em Suspense (lazy), entao no primeiro quadro o h1
    // pode ainda nao existir e ninguem recebia o foco. Tenta por ate ~1 s.
    let tentativas = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let desmontado = false;
    const focarTitulo = () => {
      // O timer/rAF pode disparar depois que o jsdom da desmonte (sem `document`).
      if (desmontado || typeof document === "undefined") return;
      const alvo = document.getElementById("main-content");
      const h1 = alvo?.querySelector("h1");
      if (h1 instanceof HTMLElement) {
        h1.setAttribute("tabindex", "-1");
        h1.focus({ preventScroll: true });
        return;
      }
      tentativas += 1;
      if (tentativas < 20) timer = setTimeout(focarTitulo, 50);
    };
    requestAnimationFrame(focarTitulo);

    prevPathRef.current = location.pathname;
    return () => {
      if (timer) clearTimeout(timer);
      // O rAF tambem pode disparar depois da desmonte: desmontado, nao foca mais.
      desmontado = true;
    };
  }, [location.pathname, deveRetomar]);

  return null;
}
