import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// `feature_flags.melhor_envio_enabled` existia no banco e nenhum codigo a lia:
// com a integracao desligada nas configuracoes a tela seguia cotando e
// comprando frete pela API do Melhor Envio.

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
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

import { useMelhorEnvio } from "./useMelhorEnvio";

const COTACAO = {
  from: { postal_code: "01001000" },
  to: { postal_code: "20010000" },
};

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(() => useMelhorEnvio(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe("useMelhorEnvio — flag melhor_envio_enabled", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.carregando = false;
    flags.linhas = [{ key: "melhor_envio_enabled", is_enabled: true }];
    invokeMock.mockResolvedValue({ data: { ok: true }, error: null });
    try {
      window.sessionStorage.setItem("me-available", "true");
    } catch {
      // jsdom sem storage: o teste da flag nao depende disso.
    }
  });

  it("com a flag desligada, a integração conta como indisponível", () => {
    flags.linhas = [{ key: "melhor_envio_enabled", is_enabled: false }];
    const { result } = montar();
    expect(result.current.integracaoAtiva).toBe(false);
    expect(result.current.meAvailable).toBe(false);
  });

  it("com a flag desligada, nenhuma chamada sai para a API", async () => {
    flags.linhas = [{ key: "melhor_envio_enabled", is_enabled: false }];
    const { result } = montar();
    await expect(
      result.current.calcularFrete.mutateAsync(COTACAO),
    ).rejects.toThrow(/desativada nas configurações/i);
    await waitFor(() => expect(invokeMock).not.toHaveBeenCalled());
  });

  it("com a flag ligada, a integração segue ativa", () => {
    const { result } = montar();
    expect(result.current.integracaoAtiva).toBe(true);
  });

  it("com a flag desligada, nenhuma operação do Melhor Envio sai", async () => {
    flags.linhas = [{ key: "melhor_envio_enabled", is_enabled: false }];
    const { result } = montar();
    const mutacoes = Object.entries(result.current).filter(
      ([, valor]) =>
        typeof (valor as { mutateAsync?: unknown })?.mutateAsync === "function",
    );
    // Guarda de regressão: se alguém adicionar uma operação nova ao hook, ela
    // entra nesta varredura automaticamente.
    expect(mutacoes.length).toBeGreaterThan(20);
    for (const [, mutacao] of mutacoes) {
      await expect(
        (
          mutacao as { mutateAsync: (p: unknown) => Promise<unknown> }
        ).mutateAsync(COTACAO),
      ).rejects.toThrow();
    }
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("flag ausente não desliga a integração", () => {
    flags.linhas = [];
    const { result } = montar();
    expect(result.current.integracaoAtiva).toBe(true);
  });

  it("enquanto as flags carregam, a chamada é barrada", async () => {
    flags.carregando = true;
    flags.linhas = [];
    const { result } = montar();
    await expect(
      result.current.calcularFrete.mutateAsync(COTACAO),
    ).rejects.toThrow(/Verificando/i);
    expect(invokeMock).not.toHaveBeenCalled();
  });
});
