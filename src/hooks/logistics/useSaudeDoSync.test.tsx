import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Etapas 071/091: sem chamada nenhuma registrada o estado é "nunca rodou", não
// "tudo certo" — era esse o caso antes de existir cron para a braspress-sync.

const { auth, linhas } = vi.hoisted(() => ({
  auth: { isAdmin: true },
  linhas: {
    erro: null as { message: string } | null,
    pendente: false,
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
    limit: () =>
      linhas.pendente
        ? new Promise(() => {})
        : Promise.resolve({
            data: linhas.erro ? null : linhas.atual,
            error: linhas.erro,
          }),
  };
  return { supabase: { from: () => builder } };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, isAdmin: auth.isAdmin }),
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
    linhas.erro = null;
    linhas.pendente = false;
    auth.isAdmin = true;
  });

  it("enquanto carrega não afirma que nunca rodou", () => {
    linhas.pendente = true;
    const { result } = montar();
    expect(result.current.isLoading).toBe(true);
    expect(result.current.saude.nuncaRodou).toBe(false);
  });

  it("leitura com erro não afirma que nunca rodou", async () => {
    linhas.erro = { message: "falhou" };
    const { result } = montar();
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.saude.nuncaRodou).toBe(false);
  });

  it("não-admin não lê a tabela (RLS) e não afirma que nunca rodou", () => {
    auth.isAdmin = false;
    const { result } = montar();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.saude.nuncaRodou).toBe(false);
  });

  it("não-admin não herda o que um admin deixou no cache", async () => {
    linhas.atual = [
      { ok: false, created_at: "2026-12-18T01:00:00Z", error_code: "500" },
      { ok: false, created_at: "2026-12-18T00:30:00Z", error_code: "500" },
    ];
    const { result, rerender } = montar();
    await waitFor(() => expect(result.current.saude.emAlerta).toBe(true));
    auth.isAdmin = false;
    rerender();
    expect(result.current.saude.emAlerta).toBe(false);
    expect(result.current.saude.ultimaEm).toBeNull();
  });

  it("sem chamada registrada diz 'nunca rodou', não 'ok'", async () => {
    const { result } = montar();
    await waitFor(() => expect(result.current.saude.nuncaRodou).toBe(true));
    expect(result.current.saude.ultimaOk).toBeNull();
    expect(result.current.saude.emAlerta).toBe(false);
  });

  it("última chamada boa não gera alerta", async () => {
    linhas.atual = [
      { ok: true, created_at: "2026-12-18T01:00:00Z", error_code: null },
      { ok: false, created_at: "2026-12-18T00:30:00Z", error_code: "500" },
    ];
    const { result } = montar();
    await waitFor(() => expect(result.current.saude.ultimaEm).not.toBeNull());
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
    await waitFor(() => expect(result.current.saude.ultimaEm).not.toBeNull());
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
