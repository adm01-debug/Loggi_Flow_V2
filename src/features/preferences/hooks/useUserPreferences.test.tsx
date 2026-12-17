import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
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
