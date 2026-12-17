import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// `feature_flags.gamification_enabled` existia no banco e nenhum codigo a lia:
// com a gamificacao desligada nas configuracoes o sistema seguia pagando XP,
// moedas e conquistas.

const { rpcMock, insertMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  insertMock: vi.fn(),
}));

const LINHA_CONQUISTA = {
  id: "a1",
  name: "Primeira Entrega",
  icon: "Award",
  requirement_value: 10,
  requirement_type: "performance",
  xp_reward: 50,
  coins_reward: 5,
};

vi.mock("@/integrations/supabase/client", () => {
  const criarBuilder = () => {
    const resultado = { data: [LINHA_CONQUISTA], error: null };
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: () => builder,
      order: () => Promise.resolve(resultado),
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
      insert: insertMock,
      then: (aceita: (v: unknown) => unknown) =>
        Promise.resolve(resultado).then(aceita),
    };
    return builder;
  };
  return { supabase: { from: () => criarBuilder(), rpc: rpcMock } };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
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

describe("useGamification — flag gamification_enabled", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.carregando = false;
    flags.linhas = [{ key: "gamification_enabled", is_enabled: true }];
    rpcMock.mockResolvedValue({ data: null, error: null });
    insertMock.mockResolvedValue({ error: null });
  });

  it("com a flag ligada, o XP continua sendo pago", async () => {
    const { result } = montar();
    await result.current.addXP(30);
    expect(rpcMock).toHaveBeenCalledWith("add_user_xp", {
      p_user_id: "u1",
      p_xp_amount: 30,
      p_coins_amount: 0,
    });
  });

  it("com a flag desligada, a gamificação conta como inativa", () => {
    flags.linhas = [{ key: "gamification_enabled", is_enabled: false }];
    const { result } = montar();
    expect(result.current.gamificacaoAtiva).toBe(false);
  });

  it("com a flag desligada, nenhum XP ou moeda é pago", async () => {
    flags.linhas = [{ key: "gamification_enabled", is_enabled: false }];
    const { result } = montar();
    await expect(result.current.addXP(30)).rejects.toThrow(
      "Gamificação desativada nas configurações",
    );
    await expect(
      result.current.awardPoints({ xp: 1, coins: 1 }),
    ).rejects.toThrow("Gamificação desativada nas configurações");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("com a flag desligada, nenhuma conquista é desbloqueada", async () => {
    flags.linhas = [{ key: "gamification_enabled", is_enabled: false }];
    const { result } = montar();
    await expect(result.current.unlockAchievement("a1")).rejects.toThrow(
      "Gamificação desativada nas configurações",
    );
    expect(insertMock).not.toHaveBeenCalled();
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("desbloqueia conquista pela RPC do servidor, sem inserir direto (SEG-04)", async () => {
    rpcMock.mockReset().mockResolvedValue({ error: null });
    insertMock.mockReset();
    const { result } = montar();
    await result.current.unlockAchievement("a1");
    // O INSERT de user_achievements ficou restrito ao backend. Quem registra
    // a conquista e paga a recompensa agora e a RPC, lendo o valor no servidor.
    expect(insertMock).not.toHaveBeenCalled();
    expect(rpcMock).toHaveBeenCalledWith("grant_user_achievement", {
      p_achievement_id: "a1",
    });
  });
  it("enquanto as flags carregam, nada é pago", async () => {
    flags.carregando = true;
    const { result } = montar();
    await expect(result.current.addXP(10)).rejects.toThrow(
      "Verificando se a gamificação está ativa",
    );
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("com a flag desligada, nenhuma operação do hook grava nada", async () => {
    flags.linhas = [{ key: "gamification_enabled", is_enabled: false }];
    const { result } = montar();
    // Espera o catalogo carregar para as leituras (saldo, conquistas,
    // historico) continuarem funcionando com a premiacao suspensa.
    await waitFor(() => expect(result.current.achievements).toHaveLength(1));
    const operacoes = Object.entries(result.current).filter(
      ([, valor]) => typeof valor === "function",
    );
    // Guarda de regressão: operação nova no hook entra nesta varredura.
    expect(operacoes.length).toBeGreaterThanOrEqual(3);
    for (const [, operacao] of operacoes) {
      await Promise.resolve(
        (operacao as (p: unknown) => unknown)({ xp: 1, coins: 1, amount: 1 }),
      ).catch(() => undefined);
    }
    expect(rpcMock).not.toHaveBeenCalled();
    expect(insertMock).not.toHaveBeenCalled();
  });
});
