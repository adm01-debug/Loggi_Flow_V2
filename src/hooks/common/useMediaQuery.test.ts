import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CONSULTA_CELULAR,
  CONSULTA_DESKTOP,
  CONSULTA_TABLET,
  useIsDesktop,
  useIsMobile,
  useIsTablet,
  useMediaQuery,
  usePrefersDarkMode,
  usePrefersReducedMotion,
} from "./useMediaQuery";

// O duplo global de `matchMedia` (src/test/setup.ts) ignora addEventListener e
// responde sempre `matches: false`. Com ele nao da para ver nem a reacao a
// mudanca de viewport nem o listener que sobra ao desmontar. Aqui o duplo
// guarda os ouvintes de verdade, para que os dois casos sejam verificaveis.
type Ouvinte = (evento: MediaQueryListEvent) => void;

interface MediaFalsa {
  media: string;
  matches: boolean;
  ouvintes: Set<Ouvinte>;
  addEventListener: (tipo: string, ouvinte: Ouvinte) => void;
  removeEventListener: (tipo: string, ouvinte: Ouvinte) => void;
}

const Q_MOBILE = CONSULTA_CELULAR;
const Q_TABLET = CONSULTA_TABLET;
const Q_DESKTOP = CONSULTA_DESKTOP;
const Q_ESCURO = "(prefers-color-scheme: dark)";
const Q_MENOS_MOVIMENTO = "(prefers-reduced-motion: reduce)";

const medias = new Map<string, MediaFalsa>();
const matchMediaOriginal = window.matchMedia;
const assinaturas = vi.fn();

function media(query: string): MediaFalsa {
  const existente = medias.get(query);
  if (existente) return existente;
  const nova: MediaFalsa = {
    media: query,
    matches: false,
    ouvintes: new Set<Ouvinte>(),
    addEventListener: (_tipo, ouvinte) => {
      assinaturas(query);
      nova.ouvintes.add(ouvinte);
    },
    removeEventListener: (_tipo, ouvinte) => {
      nova.ouvintes.delete(ouvinte);
    },
  };
  medias.set(query, nova);
  return nova;
}

/** Define a resposta do navegador antes de o hook montar. */
function definir(query: string, matches: boolean): void {
  media(query).matches = matches;
}

/** Simula o navegador avisando que a media query mudou (resize, troca de tema). */
function emitir(query: string, matches: boolean): void {
  const alvo = media(query);
  alvo.matches = matches;
  act(() => {
    for (const ouvinte of [...alvo.ouvintes]) {
      ouvinte({ matches } as MediaQueryListEvent);
    }
  });
}

beforeEach(() => {
  medias.clear();
  assinaturas.mockClear();
  window.matchMedia = vi.fn(
    (query: string) => media(query) as unknown as MediaQueryList,
  );
});

afterEach(() => {
  window.matchMedia = matchMediaOriginal;
});

describe("useMediaQuery", () => {
  it("devolve false quando a media query nao casa", () => {
    // Protege o padrao seguro: layout nao entra em modo mobile sem o navegador pedir.
    definir(Q_MOBILE, false);
    const { result } = renderHook(() => useMediaQuery(Q_MOBILE));
    expect(result.current).toBe(false);
  });

  it("devolve true quando o navegador diz que a media query casa", () => {
    // Protege a leitura inicial: o hook consulta `media.matches` no efeito,
    // em vez de ficar preso no `false` do useState.
    definir(Q_MOBILE, true);
    const { result } = renderHook(() => useMediaQuery(Q_MOBILE));
    expect(result.current).toBe(true);
  });

  it("assina o evento change da query consultada", () => {
    // Sem assinatura o layout congela no tamanho da primeira renderizacao.
    definir(Q_DESKTOP, false);
    renderHook(() => useMediaQuery(Q_DESKTOP));
    expect(window.matchMedia).toHaveBeenCalledWith(Q_DESKTOP);
    expect(media(Q_DESKTOP).ouvintes.size).toBe(1);
  });

  it("acompanha a mudanca de tamanho nos dois sentidos", () => {
    // Protege o caso de girar o celular / redimensionar a janela: o retorno
    // precisa subir para true e voltar para false.
    definir(Q_MOBILE, false);
    const { result } = renderHook(() => useMediaQuery(Q_MOBILE));
    expect(result.current).toBe(false);

    emitir(Q_MOBILE, true);
    expect(result.current).toBe(true);

    emitir(Q_MOBILE, false);
    expect(result.current).toBe(false);
  });

  it("solta o listener ao desmontar", () => {
    // Vazamento de listener e bug real em aba que fica aberta o dia todo:
    // cada navegacao deixaria um ouvinte preso a um componente morto.
    definir(Q_TABLET, false);
    const { unmount } = renderHook(() => useMediaQuery(Q_TABLET));
    expect(media(Q_TABLET).ouvintes.size).toBe(1);

    unmount();
    expect(media(Q_TABLET).ouvintes.size).toBe(0);
  });

  it("mantem apenas um listener por query apos cada mudanca", () => {
    // Com `useSyncExternalStore` a assinatura e refeita so quando a query muda,
    // entao duas mudancas de viewport NAO devem reassinar. O que nao pode
    // acontecer e sobrar ouvinte acumulado: uma query = um ouvinte, sempre.
    definir(Q_MOBILE, false);
    const { result } = renderHook(() => useMediaQuery(Q_MOBILE));
    const assinaturasIniciais = assinaturas.mock.calls.length;

    emitir(Q_MOBILE, true);
    expect(result.current).toBe(true);
    emitir(Q_MOBILE, false);
    expect(result.current).toBe(false);

    expect(media(Q_MOBILE).ouvintes.size).toBe(1);
    expect(assinaturas.mock.calls).toHaveLength(assinaturasIniciais);
  });

  it("troca de query: assina a nova e solta a antiga", () => {
    // Protege componentes que mudam a query em tempo de execucao; se a antiga
    // continuasse assinada, o estado responderia ao breakpoint errado.
    definir(Q_MOBILE, true);
    definir(Q_DESKTOP, false);
    const { result, rerender } = renderHook(
      ({ query }: { query: string }) => useMediaQuery(query),
      { initialProps: { query: Q_MOBILE } },
    );
    expect(result.current).toBe(true);

    rerender({ query: Q_DESKTOP });
    expect(result.current).toBe(false);
    expect(media(Q_MOBILE).ouvintes.size).toBe(0);
    expect(media(Q_DESKTOP).ouvintes.size).toBe(1);
  });
});

describe("atalhos de breakpoint", () => {
  const atalhos: [string, string, () => boolean][] = [
    ["useIsMobile", Q_MOBILE, useIsMobile],
    ["useIsTablet", Q_TABLET, useIsTablet],
    ["useIsDesktop", Q_DESKTOP, useIsDesktop],
    ["usePrefersDarkMode", Q_ESCURO, usePrefersDarkMode],
    ["usePrefersReducedMotion", Q_MENOS_MOVIMENTO, usePrefersReducedMotion],
  ];

  // Protege o contrato de cada atalho: a query exata e o repasse do resultado.
  // Trocar 768 por 1024 em qualquer um deles muda o layout de todo o sistema.
  it.each(atalhos)("%s consulta %s", (_nome, query, hook) => {
    definir(query, true);
    const { result } = renderHook(() => hook());
    expect(window.matchMedia).toHaveBeenCalledWith(query);
    expect(result.current).toBe(true);
  });

  it.each(atalhos)(
    "%s devolve false quando %s nao casa",
    (_nome, query, hook) => {
      definir(query, false);
      const { result } = renderHook(() => hook());
      expect(result.current).toBe(false);
    },
  );
});

describe("cortes do Tailwind (etapa 149)", () => {
  // O md do Tailwind vale a partir de 768px: 768 nao pode se comportar como
  // celular, senao a mesma largura recebe layout de celular e de desktop.
  it("768px ja e desktop, no mesmo corte do md do Tailwind", () => {
    expect(CONSULTA_CELULAR).toBe("(max-width: 767px)");
    expect(CONSULTA_TABLET).toBe("(min-width: 768px) and (max-width: 1023px)");
    expect(CONSULTA_DESKTOP).toBe("(min-width: 1024px)");
  });

  it("o caminho antigo hooks/ui/use-mobile devolve o mesmo hook", async () => {
    const antigo = await import("@/hooks/ui/use-mobile");
    expect(antigo.useIsMobile).toBe(useIsMobile);
  });
});
