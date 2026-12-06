import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// `feature_flags.rodonaves_enabled` existia no banco e nenhum codigo a lia:
// com a integracao desligada nas configuracoes as telas seguiam cotando,
// pedindo coleta e rastreando pela API da Rodonaves.

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  },
}));

const flags = vi.hoisted(() => ({
  linhas: [] as Array<{ key: string; is_enabled: boolean }>,
  carregando: false,
}));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({
    flags: flags.linhas,
    isLoading: flags.carregando,
  }),
}));

import { useRodonavesTracking } from "./useRodonavesTracking";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderHook(() => useRodonavesTracking(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe("useRodonavesTracking — flag rodonaves_enabled", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.carregando = false;
    flags.linhas = [{ key: "rodonaves_enabled", is_enabled: true }];
    invokeMock.mockResolvedValue({ data: { success: true }, error: null });
  });

  it("com a flag desligada, a integração conta como inativa", () => {
    flags.linhas = [{ key: "rodonaves_enabled", is_enabled: false }];
    const { result } = montar();
    expect(result.current.integracaoAtiva).toBe(false);
  });

  it("com a flag desligada, nenhuma operação sai para a API da Rodonaves", async () => {
    flags.linhas = [{ key: "rodonaves_enabled", is_enabled: false }];
    const { result } = montar();
    const operacoes = Object.entries(result.current).filter(
      ([, valor]) => typeof valor === "function",
    );
    // Guarda de regressão: operação nova no hook entra nesta varredura sozinha.
    expect(operacoes.length).toBeGreaterThan(20);
    for (const [, operacao] of operacoes) {
      // Algumas operacoes sao `mutateAsync` e rejeitam; o alvo aqui e provar
      // que nenhuma chega a chamar a edge function.
      await Promise.resolve(
        (operacao as (p: unknown) => unknown)({ nfNumero: "1" }),
      ).catch(() => undefined);
    }
    await waitFor(() => expect(invokeMock).not.toHaveBeenCalled());
  });

  it("com a flag ligada, a chamada sai", async () => {
    const { result } = montar();
    expect(result.current.integracaoAtiva).toBe(true);
    result.current.track({ nfNumero: "1", cnpjRemetente: "123" });
    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("rodonaves-api", {
        body: { action: "track", nfNumero: "1", cnpjRemetente: "123" },
      }),
    );
  });

  it("flag ausente não desliga a integração", () => {
    flags.linhas = [];
    const { result } = montar();
    expect(result.current.integracaoAtiva).toBe(true);
  });

  it("enquanto as flags carregam, nada sai para a API", async () => {
    flags.carregando = true;
    flags.linhas = [];
    const { result } = montar();
    result.current.track({ nfNumero: "1" });
    await waitFor(() => expect(invokeMock).not.toHaveBeenCalled());
  });
});
