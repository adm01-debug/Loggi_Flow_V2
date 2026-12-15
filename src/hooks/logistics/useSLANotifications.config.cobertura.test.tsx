import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  tabelas: {} as Record<string, unknown[] | null>,
  from: vi.fn(),
  gt: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: mocks.from },
}));

vi.mock("@/hooks/notifications/slaPushEnvio", () => ({
  enviarAlertaSLAPush: mocks.push,
}));

import { useSLANotifications } from "@/hooks/logistics/useSLANotifications";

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

describe("useSLANotifications polling e configuracao", () => {
  it("ignora entregas e coletas ja concluidas ou sem prazo", async () => {
    instalarNotification("default");
    dadosPolling(
      [
        {
          id: "1",
          numero_entrega: "E-5",
          status: "entregue",
          previsao_entrega: "2026-12-01T00:00:00.000Z",
        },
        {
          id: "2",
          numero_entrega: "E-6",
          status: "cancelada",
          previsao_entrega: "2026-12-01T00:00:00.000Z",
        },
        { id: "3", numero_entrega: "E-7", status: "pendente" },
      ],
      [
        {
          id: "4",
          numero_coleta: "C-5",
          status: "finalizada",
          data_prevista_coleta: "2026-12-01T00:00:00.000Z",
        },
        {
          id: "5",
          numero_coleta: "C-6",
          status: "cancelada",
          data_prevista_coleta: "2026-12-01T00:00:00.000Z",
        },
        { id: "6", numero_coleta: "C-7", status: "agendada" },
      ],
    );
    renderHook(() => useSLANotifications());
    await avancarPolling();
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("nao notifica duas vezes o mesmo registro e volta a notificar apos 1 hora", async () => {
    instalarNotification("default");
    dadosPolling(
      [
        {
          id: "1",
          numero_entrega: "E-8",
          status: "pendente",
          previsao_entrega: "2026-12-05T10:00:00.000Z",
        },
      ],
      [],
    );
    renderHook(() => useSLANotifications());

    await avancarPolling();
    await avancarPolling();
    expect(mocks.toast).toHaveBeenCalledTimes(1);

    // limpeza horaria do conjunto de alertas processados
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    });
    expect(mocks.toast.mock.calls.length).toBeGreaterThan(1);
  });

  it("nao consulta o banco quando as notificacoes estao desligadas", async () => {
    instalarNotification("default");
    window.localStorage.setItem(
      "sla-notification-config",
      JSON.stringify({
        enabled: false,
        criticalAlerts: true,
        warningAlerts: true,
        soundEnabled: true,
      }),
    );
    renderHook(() => useSLANotifications());
    await avancarPolling();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("critico desligado e som desligado respeitam a configuracao", async () => {
    instalarNotification("default");
    window.localStorage.setItem(
      "sla-notification-config",
      JSON.stringify({
        enabled: true,
        criticalAlerts: false,
        warningAlerts: false,
        soundEnabled: false,
      }),
    );
    dadosPolling(
      [
        {
          id: "1",
          numero_entrega: "E-9",
          status: "pendente",
          previsao_entrega: "2026-12-05T10:00:00.000Z",
        },
      ],
      [],
    );
    renderHook(() => useSLANotifications());
    await avancarPolling();
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(audio.contextos).toHaveLength(0);
  });

  it("som desligado ainda mostra o toast critico mas nao toca audio", async () => {
    instalarNotification("default");
    window.localStorage.setItem(
      "sla-notification-config",
      JSON.stringify({
        enabled: true,
        criticalAlerts: true,
        warningAlerts: false,
        soundEnabled: false,
      }),
    );
    dadosPolling(
      [
        {
          id: "1",
          numero_entrega: "E-10",
          status: "pendente",
          previsao_entrega: "2026-12-05T10:00:00.000Z",
        },
      ],
      [],
    );
    renderHook(() => useSLANotifications());
    await avancarPolling();
    expect(mocks.toast).toHaveBeenCalledTimes(1);
    expect(audio.contextos).toHaveLength(0);
  });

  it("com monitorar: false (painel do cabecalho) nao consulta o banco", async () => {
    instalarNotification("default");
    dadosPolling([], []);
    renderHook(() => useSLANotifications({ monitorar: false }));
    await avancarPolling();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("alerta critico tambem sai como push (aba fechada)", async () => {
    instalarNotification("default");
    dadosPolling(
      [
        {
          id: "1",
          numero_entrega: "E-11",
          status: "pendente",
          previsao_entrega: "2026-12-05T10:00:00.000Z",
        },
      ],
      [],
    );
    renderHook(() => useSLANotifications());
    await avancarPolling();
    expect(mocks.push).toHaveBeenCalledTimes(1);
    expect(mocks.push.mock.calls[0][0]).toMatchObject({
      message: expect.stringContaining("E-11"),
      tag: "entrega-E-11",
    });
  });

  it("pushEnabled desligado nao manda push, mas o toast continua", async () => {
    instalarNotification("default");
    window.localStorage.setItem(
      "sla-notification-config",
      JSON.stringify({
        enabled: true,
        criticalAlerts: true,
        warningAlerts: false,
        soundEnabled: false,
        pushEnabled: false,
      }),
    );
    dadosPolling(
      [
        {
          id: "1",
          numero_entrega: "E-12",
          status: "pendente",
          previsao_entrega: "2026-12-05T10:00:00.000Z",
        },
      ],
      [],
    );
    renderHook(() => useSLANotifications());
    await avancarPolling();
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledTimes(1);
  });
});
