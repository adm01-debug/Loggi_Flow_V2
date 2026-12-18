import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Etapas 071/091: sem chamada nenhuma registrada o estado é "nunca rodou", não
// "tudo certo" — era esse o caso antes de existir cron para a braspress-sync.

const { linhas } = vi.hoisted(() => ({
  linhas: {
    atual: [] as Array<{
      ok: boolean;
      created_at: string;
      error_code: string | null;
    }>,
  },
}));

vi.mock("@/integrations/supabase/client", () => {
  const builder: Record<string, unknown> = {
    select: () => builder,
    eq: () => builder,
    order: () => builder,
    limit: () => Promise.resolve({ data: linhas.atual, error: null }),
  };
  return { supabase: { from: () => builder } };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

import { useSaudeDoSync } from "./useSaudeDoSync";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(() => useSaudeDoSync(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe("useSaudeDoSync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    linhas.atual = [];
  });

  it("sem chamada registrada diz 'nunca rodou', não 'ok'", async () => {
    const { result } = montar();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.saude.nuncaRodou).toBe(true);
    expect(result.current.saude.ultimaOk).toBeNull();
    expect(result.current.saude.emAlerta).toBe(false);
  });

  it("última chamada boa não gera alerta", async () => {
    linhas.atual = [
      { ok: true, created_at: "2026-12-18T01:00:00Z", error_code: null },
      { ok: false, created_at: "2026-12-18T00:30:00Z", error_code: "500" },
    ];
    const { result } = montar();
    await waitFor(() => expect(result.current.saude.nuncaRodou).toBe(false));
    expect(result.current.saude.ultimaEm).toBe("2026-12-18T01:00:00Z");
    expect(result.current.saude.falhasSeguidas).toBe(0);
    expect(result.current.saude.emAlerta).toBe(false);
  });

  it("uma falha isolada ainda não é alerta", async () => {
    linhas.atual = [
      { ok: false, created_at: "2026-12-18T01:00:00Z", error_code: "500" },
      { ok: true, created_at: "2026-12-18T00:30:00Z", error_code: null },
    ];
    const { result } = montar();
    await waitFor(() => expect(result.current.saude.nuncaRodou).toBe(false));
    expect(result.current.saude.falhasSeguidas).toBe(1);
    expect(result.current.saude.emAlerta).toBe(false);
  });

  it("duas falhas seguidas acendem o alerta (etapa 091)", async () => {
    linhas.atual = [
      { ok: false, created_at: "2026-12-18T01:00:00Z", error_code: "500" },
      { ok: false, created_at: "2026-12-18T00:30:00Z", error_code: "500" },
      { ok: true, created_at: "2026-12-18T00:00:00Z", error_code: null },
    ];
    const { result } = montar();
    await waitFor(() => expect(result.current.saude.emAlerta).toBe(true));
    expect(result.current.saude.falhasSeguidas).toBe(2);
  });
});
