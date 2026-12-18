import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { makeQueryClient, withQuery } from "@/test/renderWithQuery";
import { useOnboarding } from "./useOnboarding";

const h = vi.hoisted(() => ({
  user: { id: "u1" } as { id: string } | null,
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: h.user }),
}));
vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({
    addXP: vi.fn(),
    unlockAchievement: vi.fn(),
    achievements: [],
  }),
}));
vi.mock("@/hooks/gamification/useAchievementNotifications", () => ({
  useAchievementNotifications: () => ({ unlockAchievement: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "insert", "update", "eq"]) {
    chain[m] = vi.fn(() => chain);
  }
  const resultado = {
    data: {
      completed_steps: [],
      current_step: 0,
      xp_earned: 0,
      completed_at: null,
    },
    error: null,
  };
  chain.maybeSingle = vi.fn(() => Promise.resolve(resultado));
  chain.single = vi.fn(() => Promise.resolve(resultado));
  return { supabase: { from: vi.fn(() => chain) } };
});

function setup() {
  return renderHook(() => useOnboarding(), {
    wrapper: withQuery(makeQueryClient()),
  });
}

describe("useOnboarding — assistente e persistencia", () => {
  beforeEach(() => {
    localStorage.clear();
    h.user = { id: "u1" };
  });

  it("restaura etapa e dispensa guardadas no localStorage do usuario", () => {
    localStorage.setItem("loggi-flow-onboarding-view:u1", "complete");
    localStorage.setItem("loggi-flow-onboarding-dismissed:u1", "1");
    const { result } = setup();
    expect(result.current.currentView).toBe("complete");
    expect(result.current.dispensado).toBe(true);
  });

  it("dismissWizard fecha e dispensa", () => {
    const { result } = setup();
    act(() => result.current.openWizard());
    expect(result.current.showWizard).toBe(true);

    act(() => result.current.dismissWizard());
    expect(result.current.showWizard).toBe(false);
    expect(result.current.dispensado).toBe(true);
    expect(localStorage.getItem("loggi-flow-onboarding-dismissed:u1")).toBe(
      "1",
    );
  });

  it("sem usuario, mudar a etapa nao grava no localStorage", () => {
    h.user = null;
    const { result } = setup();
    act(() => result.current.setCurrentView("steps"));
    expect(result.current.currentView).toBe("steps");
    expect(localStorage).toHaveLength(0);
  });

  it("storage indisponivel nao quebra a leitura nem a gravacao", () => {
    const getSpy = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("bloqueado");
      });
    const setSpy = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("bloqueado");
      });
    try {
      const { result } = setup();
      expect(result.current.currentView).toBe("welcome");
      act(() => result.current.setCurrentView("steps"));
      expect(result.current.currentView).toBe("steps");
    } finally {
      getSpy.mockRestore();
      setSpy.mockRestore();
    }
  });
});
