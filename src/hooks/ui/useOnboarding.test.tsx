import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { ReactNode } from "react";

const achievements = [{ id: "a1", code: "onboarding_profile", name: "Perfil", description: "ok", icon: "User", rarity: "common", xp_reward: 50, coins_reward: 0 }];

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-onboarding" } }),
}));
vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({ addXP: vi.fn(), unlockAchievement: vi.fn(), achievements }),
}));
vi.mock("@/hooks/gamification/useAchievementNotifications", () => ({
  useAchievementNotifications: () => ({ unlockAchievement: vi.fn() }),
}));
vi.mock("@tanstack/react-query", () => {
  const semDados = { data: null, isLoading: false };
  const mutacao = () => ({ mutate: vi.fn(), mutateAsync: vi.fn() });
  return {
    useQuery: () => semDados,
    useMutation: () => mutacao(),
    useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert: () => ({ select: () => ({ single: () => Promise.resolve({ data: {}, error: null }) }) }) }) },
}));

import { useOnboarding } from "./useOnboarding";

const wrapper = ({ children }: { children: ReactNode }) => children;

describe("useOnboarding — etapas 101 e 102", () => {
  beforeEach(() => window.localStorage.clear());

  it("guarda a etapa do tour por usuario", () => {
    const { result } = renderHook(() => useOnboarding(), { wrapper });
    expect(result.current.currentView).toBe("welcome");

    act(() => result.current.setCurrentView("steps"));

    expect(window.localStorage.getItem("loggi-flow-onboarding-view:u-onboarding")).toBe("steps");
  });

  it("dispensar esconde o tour e reabrir volta", () => {
    const { result } = renderHook(() => useOnboarding(), { wrapper });

    act(() => result.current.dispensarOnboarding());
    expect(result.current.showWizard).toBe(false);
    expect(result.current.dispensado).toBe(true);
    expect(window.localStorage.getItem("loggi-flow-onboarding-dismissed:u-onboarding")).toBe("1");

    act(() => result.current.reabrirOnboarding());
    expect(result.current.dispensado).toBe(false);
    expect(result.current.showWizard).toBe(true);
    expect(window.localStorage.getItem("loggi-flow-onboarding-dismissed:u-onboarding")).toBeNull();
  });

  it("quem nunca comecou nao aparece como concluido", () => {
    const { result } = renderHook(() => useOnboarding(), { wrapper });

    expect(result.current.isCompleted).toBe(false);
  });

  it("fechar sem dispensar nao marca a dispensa", () => {
    const { result } = renderHook(() => useOnboarding(), { wrapper });

    act(() => result.current.fecharSemDispensar());

    expect(result.current.showWizard).toBe(false);
    expect(result.current.dispensado).toBe(false);
  });
});
