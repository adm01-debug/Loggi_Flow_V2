import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// `user_levels.nexus_score` tem default 0 e nenhuma rotina o recalcula hoje.
// O hook devolvia 85 quando a linha nao existia, entao o card "Eficiencia de
// Rede" mostrava 85% para conta nova e as 4 barras de 5 ficavam acesas sempre.

const nivel = vi.hoisted(() => ({
  linha: null as null | { nexus_score: number | null; total_xp: number },
}));

vi.mock("@/integrations/supabase/client", () => {
  const criarBuilder = () => {
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: () => builder,
      order: () => Promise.resolve({ data: [], error: null }),
      maybeSingle: () => Promise.resolve({ data: nivel.linha, error: null }),
      insert: () => Promise.resolve({ error: null }),
      then: (aceita: (v: unknown) => unknown) =>
        Promise.resolve({ data: [], error: null }).then(aceita),
    };
    return builder;
  };
  return {
    supabase: {
      from: () => criarBuilder(),
      rpc: () => Promise.resolve({ data: null, error: null }),
    },
  };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({
    flags: [{ key: "gamification_enabled", is_enabled: true }],
    isLoading: false,
  }),
}));

import { useGamification } from "./useGamification";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(() => useGamification(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe("useGamification — Nexus Score real", () => {
  beforeEach(() => {
    nivel.linha = null;
  });

  it("conta sem linha em user_levels mostra 0, nao 85", async () => {
    const { result } = montar();
    await waitFor(() =>
      expect(result.current.isLoading).toBe(false),
    );
    expect(result.current.nexusScore).toBe(0);
  });

  it("mostra o nexus_score gravado na linha", async () => {
    nivel.linha = { nexus_score: 42, total_xp: 100 };
    const { result } = montar();
    await waitFor(() =>
      expect(result.current.isLoading).toBe(false),
    );
    expect(result.current.nexusScore).toBe(42);
  });

  it("nexus_score nulo tambem cai em 0", async () => {
    nivel.linha = { nexus_score: null, total_xp: 100 };
    const { result } = montar();
    await waitFor(() =>
      expect(result.current.isLoading).toBe(false),
    );
    expect(result.current.nexusScore).toBe(0);
  });
});