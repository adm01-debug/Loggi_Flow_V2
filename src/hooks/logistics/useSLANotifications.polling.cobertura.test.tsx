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

import { useSLANotifications } from "@/hooks/logistics/useSLANotifications";

const AGORA = "2026-12-07T12:00:00.000Z";

interface FakeNotificationInstance {
  title: string;
  options: Record<string, unknown>;
  onclick: (() => void) | null;
  close: ReturnType<typeof vi.fn>;
}

const notificacoes: FakeNotificationInstance[] = [];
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
      notificacoes.push(this as unknown as FakeNotificationInstance);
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
  notificacoes.length = 0;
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

describe("useSLANotifications polling de SLA", () => {
  it("entrega atrasada gera toast critico, som e notificacao do navegador", async () => {
    instalarNotification("granted");
    dadosPolling(
      [
        {
          id: "1",
          numero_entrega: "E-1",
          status: "em_transito",
          previsao_entrega: "2026-12-05T10:00:00.000Z",
        },
      ],
      [],
    );
    renderHook(() => useSLANotifications());

    await avancarPolling();

    expect(mocks.from).toHaveBeenCalledWith("entregas");
    expect(mocks.from).toHaveBeenCalledWith("coletas");
    expect(mocks.toast).toHaveBeenCalledWith({
      title: "🚨 Alerta Crítico de SLA",
      description: "Entrega E-1 está atrasada há 2 dias e 2 horas",
      variant: "destructive",
    });
    expect(notificacoes).toHaveLength(1);
    expect(notificacoes[0].title).toBe("🚨 Alerta Crítico de SLA");
    expect(notificacoes[0].options).toMatchObject({
      tag: "entrega-E-1",
      body: "Entrega E-1 está atrasada há 2 dias e 2 horas",
    });
    expect(audio.contextos).toHaveLength(1);
    expect(audio.contextos[0].oscillator.start).toHaveBeenCalledTimes(1);
    expect(audio.contextos[0].oscillator.frequency.value).toBe(880);
  });

  it("entrega ja finalizada nao gera alerta mesmo com previsao vencida", async () => {
    instalarNotification("granted");
    dadosPolling(
      [
        {
          id: "1",
          numero_entrega: "E-2",
          status: "finalizado",
          previsao_entrega: "2026-12-05T10:00:00.000Z",
        },
      ],
      [],
    );
    renderHook(() => useSLANotifications());

    await avancarPolling();

    expect(mocks.toast).not.toHaveBeenCalled();
    expect(notificacoes).toHaveLength(0);
    expect(audio.contextos).toHaveLength(0);
  });

  it("o som critico muda de frequencia e fecha o contexto ao terminar", async () => {
    instalarNotification("default");
    dadosPolling(
      [
        {
          id: "1",
          numero_entrega: "E-2",
          status: "pendente",
          previsao_entrega: "2026-12-06T00:00:00.000Z",
        },
      ],
      [],
    );
    renderHook(() => useSLANotifications());
    await avancarPolling();

    const ctx = audio.contextos[0];
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(ctx.oscillator.frequency.value).toBe(660);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(ctx.oscillator.frequency.value).toBe(880);
    expect(ctx.close).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(ctx.oscillator.stop).toHaveBeenCalledTimes(1);
    expect(ctx.close).toHaveBeenCalledTimes(1);
  });

  it("coleta atrasada gera alerta critico de coleta", async () => {
    instalarNotification("default");
    dadosPolling(
      [],
      [
        {
          id: "9",
          numero_coleta: "C-9",
          status: "agendada",
          data_prevista_coleta: "2026-12-04T12:00:00.000Z",
        },
      ],
    );
    renderHook(() => useSLANotifications());
    await avancarPolling();

    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "Coleta C-9 está atrasada há 3 dias",
        variant: "destructive",
      }),
    );
    // permissao nao concedida: nenhuma notificacao do navegador
    expect(notificacoes).toHaveLength(0);
  });

  it("avisos nao aparecem com warningAlerts desligado (padrao)", async () => {
    instalarNotification("default");
    dadosPolling(
      [
        {
          id: "1",
          numero_entrega: "E-3",
          status: "pendente",
          previsao_entrega: "2026-12-07T20:00:00.000Z",
        },
      ],
      [
        {
          id: "2",
          numero_coleta: "C-3",
          status: "agendada",
          data_prevista_coleta: "2026-12-07T18:00:00.000Z",
        },
      ],
    );
    renderHook(() => useSLANotifications());

    await avancarPolling();
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("aviso de entrega e de coleta usam a janela de 24h e 12h", async () => {
    instalarNotification("default");
    window.localStorage.setItem(
      "sla-notification-config",
      JSON.stringify({
        enabled: true,
        criticalAlerts: true,
        warningAlerts: true,
        soundEnabled: true,
      }),
    );
    dadosPolling(
      [
        {
          id: "1",
          numero_entrega: "E-4",
          status: "pendente",
          previsao_entrega: "2026-12-07T20:00:00.000Z",
        },
        {
          id: "x",
          numero_entrega: "E-LONGE",
          status: "pendente",
          previsao_entrega: "2026-12-12T20:00:00.000Z",
        },
      ],
      [
        {
          id: "2",
          numero_coleta: "C-4",
          status: "agendada",
          data_prevista_coleta: "2026-12-07T18:00:00.000Z",
        },
        {
          id: "y",
          numero_coleta: "C-LONGE",
          status: "agendada",
          data_prevista_coleta: "2026-12-09T18:00:00.000Z",
        },
      ],
    );
    renderHook(() => useSLANotifications());
    await avancarPolling();

    const descricoes = mocks.toast.mock.calls.map((c) => c[0].description);
    expect(descricoes).toEqual([
      "Entrega E-4 vence em 7 horas",
      "Coleta C-4 vence em 5 horas",
    ]);
    expect(mocks.toast.mock.calls[0][0]).toMatchObject({
      title: "⚠️ Aviso de SLA",
      variant: "default",
    });
    // som de aviso e mais curto
    expect(audio.contextos[0].oscillator.frequency.value).toBe(523);
  });
});
