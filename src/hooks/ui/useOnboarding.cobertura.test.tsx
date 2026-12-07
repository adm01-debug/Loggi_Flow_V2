import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { makeQueryClient, withQuery } from "@/test/renderWithQuery";
import { useOnboarding } from "./useOnboarding";

type Res = { data: unknown; error: { message: string } | null };

const h = vi.hoisted(() => ({
  user: { id: "u1" } as { id: string } | null,
  progress: { data: null, error: null } as Res,
  insert: { data: { id: "novo" }, error: null } as Res,
  update: { data: null, error: null } as Res,
  calls: [] as Array<[string, ...unknown[]]>,
  from: vi.fn(),
  addXP: vi.fn(),
  unlockAchievement: vi.fn(),
  achievements: [] as Array<Record<string, unknown>>,
  notify: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: h.user }),
}));
vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({
    addXP: h.addXP,
    unlockAchievement: h.unlockAchievement,
    achievements: h.achievements,
  }),
}));
vi.mock("@/hooks/gamification/useAchievementNotifications", () => ({
  useAchievementNotifications: () => ({ unlockAchievement: h.notify }),
}));
vi.mock("sonner", () => ({ toast: { success: h.toastSuccess } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: h.from },
}));

function makeChain() {
  let mode: "select" | "insert" | "update" = "select";
  const chain: Record<string, unknown> = {};
  const rec =
    (name: string, next?: typeof mode) =>
    (...args: unknown[]) => {
      h.calls.push([name, ...args]);
      if (next) mode = next;
      return chain;
    };
  chain.select = vi.fn(rec("select"));
  chain.insert = vi.fn(rec("insert", "insert"));
  chain.update = vi.fn(rec("update", "update"));
  chain.eq = vi.fn(rec("eq"));
  chain.maybeSingle = vi.fn(() => Promise.resolve(h.progress));
  chain.single = vi.fn(() => Promise.resolve(h.insert));
  chain.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve(mode === "update" ? h.update : h.progress).then(resolve);
  return chain;
}

const andamento = (over: Record<string, unknown> = {}) => ({
  completed_steps: [],
  current_step: 0,
  xp_earned: 0,
  completed_at: null,
  ...over,
});

const conquista = (id: string, code: string, over = {}) => ({
  id,
  code,
  name: `Conquista ${id}`,
  description: "desc",
  icon: null,
  rarity: null,
  xp_reward: null,
  coins_reward: null,
  ...over,
});

function setup() {
  const client = makeQueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const hook = renderHook(() => useOnboarding(), {
    wrapper: withQuery(client),
  });
  return { ...hook, invalidate };
}

const flush = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });

describe("useOnboarding — progresso e mutacoes", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    localStorage.clear();
    h.user = { id: "u1" };
    h.progress = { data: andamento(), error: null };
    h.insert = { data: { id: "novo" }, error: null };
    h.update = { data: null, error: null };
    h.calls = [];
    h.achievements = [];
    h.from.mockReset();
    h.from.mockImplementation(() => makeChain());
    h.addXP.mockReset().mockResolvedValue(undefined);
    h.unlockAchievement.mockReset().mockResolvedValue(undefined);
    h.notify.mockReset();
    h.toastSuccess.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("expoe as 6 etapas fixas e deriva o percentual do progresso salvo", async () => {
    h.progress = {
      data: andamento({
        completed_steps: ["profile", "first_client"],
        current_step: 2,
        xp_earned: 150,
      }),
      error: null,
    };
    const { result } = setup();
    await flush();

    expect(h.from).toHaveBeenCalledWith("user_onboarding");
    expect(h.calls).toContainEqual(["eq", "user_id", "u1"]);
    expect(result.current.steps).toHaveLength(6);
    expect(result.current.completedSteps).toEqual(["profile", "first_client"]);
    expect(result.current.currentStepIndex).toBe(2);
    expect(result.current.totalXpEarned).toBe(150);
    expect(result.current.progressPercentage).toBeCloseTo(33.33, 1);
    expect(result.current.isCompleted).toBe(false);
    expect(result.current.isStepCompleted("profile")).toBe(true);
    expect(result.current.isStepCompleted("first_delivery")).toBe(false);
  });

  it("usuario novo (sem registro) e carregando nao contam como onboarding concluido", async () => {
    h.progress = { data: null, error: null };
    const { result } = setup();
    expect(result.current.isCompleted).toBe(false);
    await flush();
    expect(result.current.isCompleted).toBe(false);
  });

  it("onboarding concluido (completed_at preenchido) marca isCompleted", async () => {
    h.progress = {
      data: andamento({ completed_at: "2026-01-01T00:00:00Z" }),
      error: null,
    };
    const { result } = setup();
    await flush();
    expect(result.current.isCompleted).toBe(true);
  });

  it("usuario novo (sem registro) cria o progresso e abre o assistente", async () => {
    h.progress = { data: null, error: null };
    const { result, invalidate } = setup();
    await flush();

    const insert = h.calls.find((c) => c[0] === "insert");
    expect(insert?.[1]).toEqual({ user_id: "u1" });
    expect(result.current.showWizard).toBe(true);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["onboarding"] });
  });

  it("sem usuario nao consulta nem inicializa", async () => {
    h.user = null;
    const { result } = setup();
    await flush();
    expect(h.from).not.toHaveBeenCalled();
    expect(result.current.showWizard).toBe(false);
    expect(result.current.totalXpEarned).toBe(0);
  });

  it("erro ao criar o progresso nao abre o assistente", async () => {
    h.progress = { data: null, error: null };
    h.insert = { data: null, error: { message: "rls" } };
    const { result } = setup();
    await flush();
    expect(h.calls.some((c) => c[0] === "insert")).toBe(true);
    expect(result.current.showWizard).toBe(false);
  });

  it("completeStep grava passo, XP e ofereca toast de continuidade", async () => {
    h.progress = {
      data: andamento({ completed_steps: ["profile"], xp_earned: 50 }),
      error: null,
    };
    const { result, invalidate } = setup();
    await flush();
    h.calls = [];

    act(() => result.current.completeStep("first_client"));
    await flush();

    const update = h.calls.find((c) => c[0] === "update");
    expect(update?.[1]).toMatchObject({
      completed_steps: ["profile", "first_client"],
      current_step: 2,
      xp_earned: 150,
      completed_at: null,
    });
    expect(h.calls).toContainEqual(["eq", "user_id", "u1"]);
    expect(h.addXP).toHaveBeenCalledWith({ amount: 100, reason: "onboarding" });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["onboarding"] });
    expect(h.toastSuccess).toHaveBeenCalledWith("+100 XP conquistados!", {
      description: "Continue completando os passos!",
    });
    expect(h.unlockAchievement).not.toHaveBeenCalled();
    expect(h.notify).not.toHaveBeenCalled();
  });

  it("passo com conquista cadastrada desbloqueia e notifica com padroes", async () => {
    h.achievements = [conquista("c1", "onboarding_profile")];
    const { result } = setup();
    await flush();

    act(() => result.current.completeStep("profile"));
    await flush();

    expect(h.unlockAchievement).toHaveBeenCalledWith("c1");
    expect(h.notify).toHaveBeenCalledTimes(1);
    expect(h.notify).toHaveBeenCalledWith({
      id: "c1",
      name: "Conquista c1",
      description: "desc",
      icon: "Award",
      rarity: "common",
      xpReward: 0,
      coinsReward: 0,
    });
  });

  it("passo ja concluido nao dispara nova gravacao", async () => {
    h.progress = {
      data: andamento({ completed_steps: ["profile"] }),
      error: null,
    };
    const { result } = setup();
    await flush();
    h.calls = [];

    act(() => result.current.completeStep("profile"));
    await flush();

    expect(h.calls.some((c) => c[0] === "update")).toBe(false);
    expect(h.addXP).not.toHaveBeenCalled();
  });

  it("id de passo inexistente nao grava nada", async () => {
    const { result } = setup();
    await flush();
    h.calls = [];

    act(() => result.current.completeStep("nao_existe"));
    await flush();

    expect(h.calls.some((c) => c[0] === "update")).toBe(false);
    expect(h.toastSuccess).not.toHaveBeenCalled();
  });

  it("erro no update nao concede XP nem mostra toast", async () => {
    h.update = { data: null, error: { message: "falhou" } };
    const { result } = setup();
    await flush();

    act(() => result.current.completeStep("profile"));
    await flush();

    expect(h.addXP).not.toHaveBeenCalled();
    expect(h.toastSuccess).not.toHaveBeenCalled();
  });

  it("ultimo passo conclui o onboarding e notifica a conquista mestra apos 2s", async () => {
    h.progress = {
      data: andamento({
        completed_steps: [
          "profile",
          "first_client",
          "first_carrier",
          "first_delivery",
          "explore_dashboard",
        ],
        current_step: 5,
        xp_earned: 450,
      }),
      error: null,
    };
    h.achievements = [
      conquista("c6", "onboarding_coleta", { icon: "Bell", rarity: "rare" }),
      conquista("m1", "onboarding_master", { xp_reward: 500, coins_reward: 9 }),
    ];
    const { result } = setup();
    await flush();
    h.calls = [];

    act(() => result.current.completeStep("notifications"));
    await flush();

    const update = h.calls.find((c) => c[0] === "update");
    const gravado = update?.[1] as Record<string, unknown>;
    expect(gravado.current_step).toBe(6);
    expect(gravado.xp_earned).toBe(525);
    expect(typeof gravado.completed_at).toBe("string");
    expect(h.unlockAchievement).toHaveBeenCalledWith("c6");
    expect(h.unlockAchievement).toHaveBeenCalledWith("m1");
    expect(h.toastSuccess).toHaveBeenCalledWith("+75 XP conquistados!", {
      description: expect.stringContaining("completou o onboarding"),
    });
    // so a conquista do passo agora; a mestra espera 2s
    expect(h.notify).toHaveBeenCalledTimes(1);
    expect(h.notify.mock.calls[0][0]).toMatchObject({
      id: "c6",
      icon: "Bell",
      rarity: "rare",
    });

    act(() => {
      vi.advanceTimersByTime(1900);
    });
    expect(h.notify).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(h.notify).toHaveBeenCalledTimes(2);
    expect(h.notify.mock.calls[1][0]).toEqual({
      id: "m1",
      name: "Conquista m1",
      description: "desc",
      icon: "Trophy",
      rarity: "legendary",
      xpReward: 500,
      coinsReward: 9,
    });
  });

  it("desmontar antes dos 2s cancela a notificacao da conquista mestra", async () => {
    h.progress = {
      data: andamento({
        completed_steps: [
          "profile",
          "first_client",
          "first_carrier",
          "first_delivery",
          "explore_dashboard",
        ],
      }),
      error: null,
    };
    h.achievements = [conquista("m1", "onboarding_master")];
    const { result, unmount } = setup();
    await flush();

    act(() => result.current.completeStep("notifications"));
    await flush();
    unmount();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(h.notify).not.toHaveBeenCalled();
  });
});
