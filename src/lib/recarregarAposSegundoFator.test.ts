import { describe, it, expect, vi, beforeEach } from "vitest";
import type { QueryClient } from "@tanstack/react-query";

const auth = vi.hoisted(() => ({
  onAuthStateChange: vi.fn(),
  getSession: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("sonner", () => ({ toast: { info: vi.fn() } }));

import {
  recarregarAposSegundoFator,
  recusaPorSegundoFator,
} from "./recarregarAposSegundoFator";

describe("recarregarAposSegundoFator", () => {
  it("so invalida o cache quando o segundo fator e verificado", () => {
    const invalidateQueries = vi.fn();
    recarregarAposSegundoFator({ invalidateQueries } as unknown as QueryClient);
    const ouvinte = auth.onAuthStateChange.mock.calls[0][0] as (
      e: string,
    ) => void;

    ouvinte("SIGNED_IN");
    ouvinte("TOKEN_REFRESHED");
    expect(invalidateQueries).not.toHaveBeenCalled();

    ouvinte("MFA_CHALLENGE_VERIFIED");
    expect(invalidateQueries).toHaveBeenCalledTimes(1);
  });
});

describe("recusaPorSegundoFator", () => {
  const sessao = (factors: { status: string }[]) => ({
    data: { session: { user: { factors } } },
  });
  beforeEach(() => vi.clearAllMocks());

  it("deixa os outros erros para o aviso global", () => {
    expect(recusaPorSegundoFator(new Error("rede"))).toBe(false);
    expect(auth.getSession).not.toHaveBeenCalled();
  });

  it("entre a senha e o codigo nao derruba a sessao", async () => {
    auth.getSession.mockResolvedValue(sessao([{ status: "verified" }]));
    expect(recusaPorSegundoFator({ hint: "mfa_required" })).toBe(true);
    await Promise.resolve();
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("sessao que nao conhece o fator sai para entrar de novo", async () => {
    auth.getSession.mockResolvedValue(sessao([]));
    expect(recusaPorSegundoFator({ hint: "mfa_required" })).toBe(true);
    await vi.waitFor(() =>
      expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" }),
    );
  });
});
