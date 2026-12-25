import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const estado = {
  usuario: null as { id: string } | null,
  linha: null as Record<string, unknown> | null,
  upserts: [] as Record<string, unknown>[],
};

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: estado.usuario }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: estado.linha, error: null }),
        }),
      }),
      upsert: async (payload: Record<string, unknown>) => {
        estado.upserts.push(payload);
        return { error: null };
      },
    }),
  },
}));

import { useUserPreferences } from "./useUserPreferences";

function envolver(cliente: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  );
}

const criarCliente = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("useUserPreferences por usuário (etapa 192)", () => {
  beforeEach(() => {
    localStorage.clear();
    estado.usuario = null;
    estado.linha = null;
    estado.upserts = [];
    document.documentElement.className = "";
  });

  it("deslogado continua guardando no navegador", () => {
    const { result } = renderHook(() => useUserPreferences(), {
      wrapper: envolver(criarCliente()),
    });
    act(() => result.current.updatePreference("density", "compact"));
    expect(result.current.preferences.density).toBe("compact");
    expect(localStorage.getItem("logiflow-user-prefs")).toContain("compact");
    expect(estado.upserts).toHaveLength(0);
  });

  it("logado aplica a preferência que veio do banco", async () => {
    estado.usuario = { id: "u1" };
    estado.linha = {
      ui_preferences: {
        theme: "dark",
        accessibility: { highContrast: true },
      },
    };
    const { result } = renderHook(() => useUserPreferences(), {
      wrapper: envolver(criarCliente()),
    });
    await waitFor(() =>
      expect(result.current.preferences.accessibility.highContrast).toBe(true),
    );
    expect(result.current.preferences.theme).toBe("dark");
    expect(document.documentElement.classList.contains("high-contrast")).toBe(
      true,
    );
    // Campo ausente na linha volta ao padrão, em vez de virar undefined.
    expect(result.current.preferences.accessibility.fontSize).toBe("md");
  });

  it("primeiro acesso logado sobe o que estava no navegador", async () => {
    localStorage.setItem(
      "logiflow-user-prefs",
      JSON.stringify({ density: "comfortable" }),
    );
    estado.usuario = { id: "u1" };
    renderHook(() => useUserPreferences(), {
      wrapper: envolver(criarCliente()),
    });
    await waitFor(() => expect(estado.upserts).toHaveLength(1));
    const enviado = estado.upserts[0].ui_preferences as {
      density: string;
    };
    expect(enviado.density).toBe("comfortable");
    expect(estado.upserts[0].user_id).toBe("u1");
  });

  it("logado salva a mudança no banco além do navegador", async () => {
    estado.usuario = { id: "u1" };
    estado.linha = null;
    const { result } = renderHook(() => useUserPreferences(), {
      wrapper: envolver(criarCliente()),
    });
    await waitFor(() => expect(estado.upserts).toHaveLength(1));
    act(() => result.current.updateAccessibility("fontSize", "xl"));
    await waitFor(() => expect(estado.upserts).toHaveLength(2));
    const enviado = estado.upserts[1].ui_preferences as {
      accessibility: { fontSize: string };
    };
    expect(enviado.accessibility.fontSize).toBe("xl");
  });
});

describe("cor de destaque vira token HSL (E001)", () => {
  const HSL = /^\d+(\.\d+)? \d+(\.\d+)?% \d+(\.\d+)?%$/;
  const estilo = () => document.documentElement.style;

  beforeEach(() => {
    localStorage.clear();
    estado.usuario = { id: "u1" };
    estado.linha = null;
    estado.upserts = [];
    document.documentElement.removeAttribute("style");
  });

  it("padrão não escreve --primary inline e deixa valer o token do tema", async () => {
    estado.linha = { ui_preferences: { theme: "dark" } };
    const { result } = renderHook(() => useUserPreferences(), {
      wrapper: envolver(criarCliente()),
    });
    await waitFor(() => expect(result.current.preferences.theme).toBe("dark"));
    expect(result.current.preferences.gamification.accentColor).toBe("#0ea5e9");
    expect(estilo().getPropertyValue("--primary")).toBe("");
    expect(estilo().getPropertyValue("--primary-foreground")).toBe("");
  });

  it("o vermelho antigo salvo no banco volta para o azul do sistema", async () => {
    estado.linha = {
      ui_preferences: { theme: "dark", gamification: { accentColor: "#ea384c" } },
    };
    const { result } = renderHook(() => useUserPreferences(), {
      wrapper: envolver(criarCliente()),
    });
    await waitFor(() => expect(result.current.preferences.theme).toBe("dark"));
    expect(result.current.preferences.gamification.accentColor).toBe("#0ea5e9");
    expect(estilo().getPropertyValue("--primary")).toBe("");
  });

  it("outra amostra grava H S% L% e o texto de maior contraste", async () => {
    const { result } = renderHook(() => useUserPreferences(), {
      wrapper: envolver(criarCliente()),
    });
    act(() => result.current.updateGamification("accentColor", "#10b981"));
    await waitFor(() =>
      expect(estilo().getPropertyValue("--primary")).toBe("160 84% 39%"),
    );
    expect(estilo().getPropertyValue("--primary")).toMatch(HSL);
    expect(estilo().getPropertyValue("--primary-foreground")).toBe("222 47% 4%");

    act(() => result.current.updateGamification("accentColor", "#0ea5e9"));
    await waitFor(() => expect(estilo().getPropertyValue("--primary")).toBe(""));
    expect(estilo().getPropertyValue("--primary-foreground")).toBe("");
  });

  it("no tema escuro o texto sobre o azul padrão passa de 4,5:1", () => {
    const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    const raiz = css.slice(css.indexOf(":root {"), css.indexOf(".light {"));
    const claro = css.slice(css.indexOf(".light {"), css.indexOf(".high-contrast {"));
    const token = (bloco: string, nome: string) =>
      new RegExp(`--${nome}:\\s*([^;]+);`).exec(bloco)?.[1].trim();
    expect(token(raiz, "primary")).toBe("199 89% 48%");
    expect(token(raiz, "primary-foreground")).toBe("222 47% 4%");
    expect(token(claro, "primary-foreground")).toBe("0 0% 100%");

    const rgb = (hsl: string) => {
      const [h, s, l] = hsl.split(" ").map((v) => parseFloat(v));
      const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
      const f = (n: number) => {
        const k = (n + h / 30) % 12;
        return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      };
      return [f(0), f(8), f(4)];
    };
    const lum = (hsl: string) => {
      const [r, g, b] = rgb(hsl).map((c) =>
        c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const fundo = lum(token(raiz, "primary")!);
    const texto = lum(token(raiz, "primary-foreground")!);
    const contraste = (Math.max(fundo, texto) + 0.05) / (Math.min(fundo, texto) + 0.05);
    expect(contraste).toBeGreaterThanOrEqual(4.5);
  });
});
