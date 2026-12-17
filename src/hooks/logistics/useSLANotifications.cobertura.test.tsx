import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  tabelas: {} as Record<string, unknown[] | null>,
  from: vi.fn(),
  gt: vi.fn(),
}));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: mocks.from },
}));

import {
  requestNotificationPermission,
  useSLANotifications,
} from "@/hooks/logistics/useSLANotifications";

const AGORA = "2026-12-07T12:00:00.000Z";

const audio = {
  contextos: [] as Array<{
    close: ReturnType<typeof vi.fn>;
    oscillator: {
      start: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
      frequency: { value: number };
    };
  }>,
};

function instalarNotification(permissao: "default" | "granted" | "denied") {
  class FakeNotification {
    static readonly permission = permissao;
    static readonly requestPermission = vi.fn();
    title: string;
    options: Record<string, unknown>;
    onclick: (() => void) | null = null;
    close = vi.fn();
    constructor(title: string, options: Record<string, unknown>) {
      this.title = title;
      this.options = options;
    }
  }
  vi.stubGlobal("Notification", FakeNotification);
  return FakeNotification;
}

function instalarServiceWorker() {
  Object.defineProperty(window.navigator, "serviceWorker", {
    value: {},
    configurable: true,
  });
}

function instalarAudio() {
  class FakeAudioContext {
    destination = {};
    close = vi.fn().mockResolvedValue(undefined);
    oscillator = {
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      frequency: { value: 0 },
    };
    createOscillator() {
      return this.oscillator;
    }
    createGain() {
      return { connect: vi.fn(), gain: { value: 0 } };
    }
    constructor() {
      audio.contextos.push(this);
    }
  }
  vi.stubGlobal("AudioContext", FakeAudioContext);
}

function dadosPolling(entregas: unknown[] | null, coletas: unknown[] | null) {
  mocks.tabelas.entregas = entregas;
  mocks.tabelas.coletas = coletas;
}

async function avancarPolling() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60000);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(AGORA));
  vi.clearAllMocks();
  window.localStorage.clear();
  audio.contextos.length = 0;
  mocks.tabelas = {};
  mocks.from.mockImplementation((tabela: string) => ({
    select: vi.fn().mockReturnValue({
      gt: mocks.gt.mockImplementation(() => ({
        limit: vi
          .fn()
          .mockResolvedValue({ data: mocks.tabelas[tabela] ?? null }),
      })),
    }),
  }));
  instalarServiceWorker();
  instalarAudio();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("requestNotificationPermission", () => {
  it("devolve denied quando o navegador nao suporta notificacoes", async () => {
    vi.stubGlobal("Notification", undefined);
    delete (window as unknown as Record<string, unknown>).Notification;
    expect(await requestNotificationPermission()).toBe("denied");
  });

  it("repassa a resposta do navegador quando suportado", async () => {
    const Fake = instalarNotification("default");
    Fake.requestPermission.mockResolvedValueOnce("granted");
    expect(await requestNotificationPermission()).toBe("granted");
  });

  it("devolve denied quando o pedido de permissao lanca erro", async () => {
    const Fake = instalarNotification("default");
    Fake.requestPermission.mockRejectedValueOnce(new Error("bloqueado"));
    expect(await requestNotificationPermission()).toBe("denied");
  });
});

describe("useSLANotifications estado e configuracao", () => {
  it("le a permissao atual e expoe suporte e configuracao padrao", () => {
    instalarNotification("granted");
    const { result } = renderHook(() => useSLANotifications());
    expect(result.current.permission).toBe("granted");
    expect(result.current.isSupported).toBe(true);
    expect(result.current.config).toEqual({
      enabled: true,
      criticalAlerts: true,
      warningAlerts: false,
      soundEnabled: true,
      pushEnabled: true,
    });
  });

  it("sem suporte a permissao fica default", () => {
    delete (window as unknown as Record<string, unknown>).Notification;
    const { result } = renderHook(() => useSLANotifications());
    expect(result.current.permission).toBe("default");
    expect(result.current.isSupported).toBe(false);
  });

  it("carrega a configuracao salva e persiste alteracoes", () => {
    instalarNotification("default");
    window.localStorage.setItem(
      "sla-notification-config",
      JSON.stringify({
        enabled: true,
        criticalAlerts: false,
        warningAlerts: true,
        soundEnabled: false,
      }),
    );
    const { result } = renderHook(() => useSLANotifications());
    expect(result.current.config.criticalAlerts).toBe(false);

    act(() => {
      result.current.setConfig({ ...result.current.config, enabled: false });
    });
    expect(
      JSON.parse(window.localStorage.getItem("sla-notification-config") ?? ""),
    ).toMatchObject({ enabled: false, warningAlerts: true });
  });

  it("configuracao salva corrompida volta ao padrao", () => {
    instalarNotification("default");
    window.localStorage.setItem("sla-notification-config", "{nao-e-json");
    const { result } = renderHook(() => useSLANotifications());
    expect(result.current.config.enabled).toBe(true);
    expect(result.current.config.warningAlerts).toBe(false);
  });
});

describe("useSLANotifications.requestPermission", () => {
  it("permissao concedida atualiza o estado e avisa o usuario", async () => {
    const Fake = instalarNotification("default");
    Fake.requestPermission.mockResolvedValueOnce("granted");
    const { result } = renderHook(() => useSLANotifications());

    let retorno: unknown;
    await act(async () => {
      retorno = await result.current.requestPermission();
    });

    expect(retorno).toBe("granted");
    expect(result.current.permission).toBe("granted");
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Notificações ativadas" }),
    );
  });

  it("permissao negada mostra aviso destrutivo", async () => {
    const Fake = instalarNotification("default");
    Fake.requestPermission.mockResolvedValueOnce("denied");
    const { result } = renderHook(() => useSLANotifications());

    await act(async () => {
      await result.current.requestPermission();
    });

    expect(result.current.permission).toBe("denied");
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Notificações bloqueadas",
        variant: "destructive",
      }),
    );
  });

  it("resposta default nao dispara aviso", async () => {
    const Fake = instalarNotification("default");
    Fake.requestPermission.mockResolvedValueOnce("default");
    const { result } = renderHook(() => useSLANotifications());

    await act(async () => {
      await result.current.requestPermission();
    });

    expect(mocks.toast).not.toHaveBeenCalled();
  });
});
