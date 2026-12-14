import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { makeQueryClient, withQuery } from "@/test/renderWithQuery";
import { useNotificationPreferences } from "./useNotificationPreferences";

type Res = { data: unknown; error: { message: string } | null };

const h = vi.hoisted(() => ({
  user: { id: "u1" } as { id: string } | null,
  select: { data: null, error: null } as Res,
  insert: { data: null, error: null } as Res,
  update: { data: null, error: null } as Res,
  calls: [] as Array<[string, ...unknown[]]>,
  from: vi.fn(),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: h.user }),
}));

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
  chain.maybeSingle = vi.fn(() => Promise.resolve(h.select));
  chain.single = vi.fn(() => Promise.resolve(h.insert));
  chain.then = (resolve: (v: unknown) => unknown) =>
    Promise.resolve(mode === "update" ? h.update : h.select).then(resolve);
  return chain;
}

const row = (over: Record<string, unknown> = {}) => ({
  user_id: "u1",
  notifications_email: true,
  notifications_push: true,
  notifications_whatsapp: null,
  notifications_sla: true,
  notifications_ocorrencias: true,
  notifications_coletas: true,
  notifications_entregas: true,
  notifications_custos: true,
  notifications_achievements: true,
  ...over,
});

function setup() {
  const client = makeQueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const hook = renderHook(() => useNotificationPreferences(), {
    wrapper: withQuery(client),
  });
  return { ...hook, invalidate };
}

describe("useNotificationPreferences", () => {
  beforeEach(() => {
    localStorage.clear();
    h.user = { id: "u1" };
    h.select = { data: row(), error: null };
    h.insert = { data: row(), error: null };
    h.update = { data: null, error: null };
    h.calls = [];
    h.from.mockReset();
    h.from.mockImplementation(() => makeChain());
  });

  it("antes de carregar usa os padroes, isLoaded=false e mostra tudo", () => {
    const { result } = setup();
    expect(result.current.isLoaded).toBe(false);
    expect(result.current.preferences.notifications_email).toBe(true);
    expect(result.current.shouldShowNotification("sla")).toBe(true);
  });

  it("carrega do banco e assume true para whatsapp nulo", async () => {
    h.select = {
      data: row({ notifications_sla: false, notifications_whatsapp: null }),
      error: null,
    };
    const { result } = setup();
    await waitFor(() => expect(result.current.isLoaded).toBe(true));

    expect(h.from).toHaveBeenCalledWith("user_notification_preferences");
    expect(h.calls).toContainEqual(["eq", "user_id", "u1"]);
    expect(result.current.preferences.notifications_sla).toBe(false);
    expect(result.current.preferences.notifications_whatsapp).toBe(true);
  });

  it("sem registro, migra o localStorage para o banco e limpa a chave", async () => {
    h.select = { data: null, error: null };
    h.insert = { data: row({ notifications_email: false }), error: null };
    localStorage.setItem(
      "notification_prefs_u1",
      JSON.stringify({ notifications_email: false }),
    );
    const { result } = setup();
    await waitFor(() => expect(result.current.isLoaded).toBe(true));

    const insert = h.calls.find((c) => c[0] === "insert");
    expect(insert?.[1]).toMatchObject({
      user_id: "u1",
      notifications_email: false,
      notifications_push: true,
    });
    expect(localStorage.getItem("notification_prefs_u1")).toBeNull();
    expect(result.current.preferences.notifications_email).toBe(false);
  });

  it("sem registro e com localStorage corrompido, cria com os padroes", async () => {
    h.select = { data: null, error: null };
    localStorage.setItem("notification_prefs_u1", "{nao-json");
    const { result } = setup();
    await waitFor(() => expect(result.current.isLoaded).toBe(true));

    const insert = h.calls.find((c) => c[0] === "insert");
    expect(insert?.[1]).toMatchObject({
      user_id: "u1",
      notifications_email: true,
      notifications_achievements: true,
    });
  });

  it("sem registro e sem localStorage, cria com os padroes", async () => {
    h.select = { data: null, error: null };
    const { result } = setup();
    await waitFor(() => expect(result.current.isLoaded).toBe(true));
    expect(h.calls.some((c) => c[0] === "insert")).toBe(true);
  });

  it("falha no insert da migracao mantem o localStorage e nao carrega", async () => {
    h.select = { data: null, error: null };
    h.insert = { data: null, error: { message: "rls" } };
    localStorage.setItem(
      "notification_prefs_u1",
      JSON.stringify({ notifications_push: false }),
    );
    const { result } = setup();
    await waitFor(() =>
      expect(h.calls.some((c) => c[0] === "insert")).toBe(true),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.isLoaded).toBe(false);
    expect(localStorage.getItem("notification_prefs_u1")).not.toBeNull();
  });

  it("erro na leitura nao marca como carregado", async () => {
    h.select = { data: null, error: { message: "boom" } };
    const { result } = setup();
    await waitFor(() => expect(h.from).toHaveBeenCalled());
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.isLoaded).toBe(false);
    expect(h.calls.some((c) => c[0] === "insert")).toBe(false);
  });

  it("sem usuario nao consulta o banco", async () => {
    h.user = null;
    const { result } = setup();
    await act(async () => {
      await Promise.resolve();
    });
    expect(h.from).not.toHaveBeenCalled();
    expect(result.current.isLoaded).toBe(false);
  });

  it("updatePreference grava so a chave alterada e invalida a consulta", async () => {
    const { result, invalidate } = setup();
    await waitFor(() => expect(result.current.isLoaded).toBe(true));
    h.calls = [];

    act(() => result.current.updatePreference("notifications_sla", false));

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ["notification-preferences", "u1"],
      }),
    );
    expect(h.calls).toContainEqual(["update", { notifications_sla: false }]);
    expect(h.calls).toContainEqual(["eq", "user_id", "u1"]);
  });

  it("savePreferences grava todas as preferencias", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.isLoaded).toBe(true));
    h.calls = [];
    const all = { ...result.current.preferences, notifications_custos: false };

    await act(async () => {
      await result.current.savePreferences(all);
    });

    expect(h.calls).toContainEqual(["update", all]);
  });

  it("savePreferences rejeita quando o banco recusa (a tela nao anuncia salvo)", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.isLoaded).toBe(true));
    h.update = { data: null, error: { message: "rls" } };

    await expect(
      result.current.savePreferences(result.current.preferences),
    ).rejects.toBeTruthy();
  });

  it("erro ao gravar nao invalida a consulta", async () => {
    const { result, invalidate } = setup();
    await waitFor(() => expect(result.current.isLoaded).toBe(true));
    invalidate.mockClear();
    h.update = { data: null, error: { message: "rls" } };

    act(() => result.current.updatePreference("notifications_push", false));
    await waitFor(() =>
      expect(h.calls.some((c) => c[0] === "update")).toBe(true),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(invalidate).not.toHaveBeenCalled();
  });

  describe("regras de exibicao", () => {
    async function loaded(over: Record<string, unknown>) {
      h.select = { data: row(over), error: null };
      const hook = setup();
      await waitFor(() => expect(hook.result.current.isLoaded).toBe(true));
      return hook.result;
    }

    it("push desligado bloqueia tudo, inclusive o navegador", async () => {
      const r = await loaded({ notifications_push: false });
      expect(r.current.shouldShowNotification("sla")).toBe(false);
      expect(r.current.shouldShowBrowserNotification("info")).toBe(false);
    });

    it("tipo mapeado respeita a preferencia da categoria", async () => {
      const r = await loaded({ notifications_sla: false });
      expect(r.current.shouldShowNotification("SLA_Critical")).toBe(false);
      expect(r.current.shouldShowNotification("entrega")).toBe(true);
    });

    it("tipo desconhecido e permitido quando push esta ligado", async () => {
      const r = await loaded({});
      expect(r.current.shouldShowNotification("qualquer-coisa")).toBe(true);
    });

    it("metadata.category desligada bloqueia mesmo com tipo generico", async () => {
      const r = await loaded({ notifications_custos: false });
      expect(
        r.current.shouldShowNotification("info", { category: "Cost" }),
      ).toBe(false);
      expect(
        r.current.shouldShowNotification("info", { category: "inexistente" }),
      ).toBe(true);
    });

    it("conquista e achievement usam notifications_achievements", async () => {
      const r = await loaded({ notifications_achievements: false });
      expect(r.current.shouldShowNotification("conquista")).toBe(false);
      expect(r.current.shouldShowNotification("achievement")).toBe(false);
    });

    it("email desligado bloqueia o envio de email, mas nao a notificacao in-app", async () => {
      const r = await loaded({ notifications_email: false });
      expect(r.current.shouldSendEmailNotification("sla")).toBe(false);
      expect(r.current.shouldShowNotification("sla")).toBe(true);
    });

    it("email ligado ainda respeita a categoria", async () => {
      const r = await loaded({ notifications_coletas: false });
      expect(r.current.shouldSendEmailNotification("coleta")).toBe(false);
      expect(r.current.shouldSendEmailNotification("ocorrencia")).toBe(true);
    });

    it("browser ligado ainda respeita a categoria", async () => {
      const r = await loaded({ notifications_ocorrencias: false });
      expect(r.current.shouldShowBrowserNotification("ocorrencias")).toBe(
        false,
      );
      expect(r.current.shouldShowBrowserNotification("entregas")).toBe(true);
    });
  });
});
