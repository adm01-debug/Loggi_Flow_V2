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

const entregaAtrasada = [
  {
    id: "1",
    numero_entrega: "E-20",
    status: "pendente",
    previsao_entrega: "2026-12-05T10:00:00.000Z",
  },
];

describe("useSLANotifications notificacao do navegador e limpeza", () => {
  it("clicar na notificacao foca a janela, fecha e vai ao painel de SLA", async () => {
    instalarNotification("granted");
    const foco = vi.spyOn(window, "focus").mockImplementation(() => undefined);
    const local = { href: "/" };
    vi.stubGlobal("location", local);
    dadosPolling(entregaAtrasada, []);
    renderHook(() => useSLANotifications());
    await avancarPolling();

    expect(notificacoes).toHaveLength(1);
    notificacoes[0].onclick?.();

    expect(foco).toHaveBeenCalledTimes(1);
    expect(notificacoes[0].close).toHaveBeenCalledTimes(1);
    expect(local.href).toBe("/sla-dashboard");
    foco.mockRestore();
  });

  it("fecha a notificacao sozinha apos 30 segundos", async () => {
    instalarNotification("granted");
    dadosPolling(entregaAtrasada, []);
    renderHook(() => useSLANotifications());
    await avancarPolling();

    expect(notificacoes[0].close).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(notificacoes[0].close).toHaveBeenCalledTimes(1);
  });

  it("ao desmontar fecha notificacao e contexto de audio pendentes", async () => {
    instalarNotification("granted");
    dadosPolling(entregaAtrasada, []);
    const { unmount } = renderHook(() => useSLANotifications());
    await avancarPolling();

    expect(audio.contextos[0].close).not.toHaveBeenCalled();
    unmount();

    expect(notificacoes[0].close).toHaveBeenCalledTimes(1);
    expect(audio.contextos[0].oscillator.stop).toHaveBeenCalledTimes(1);
    expect(audio.contextos[0].close).toHaveBeenCalledTimes(1);
  });

  it("falha ao criar a notificacao nao impede o toast", async () => {
    class NotificationQuebrada {
      static readonly permission = "granted";
      constructor() {
        throw new Error("sem permissao real");
      }
    }
    vi.stubGlobal("Notification", NotificationQuebrada);
    dadosPolling(entregaAtrasada, []);
    renderHook(() => useSLANotifications());
    await avancarPolling();

    expect(mocks.toast).toHaveBeenCalledTimes(1);
  });

  it("sem AudioContext o alerta segue so com o toast", async () => {
    instalarNotification("default");
    vi.stubGlobal("AudioContext", undefined);
    dadosPolling(entregaAtrasada, []);
    renderHook(() => useSLANotifications());
    await avancarPolling();

    expect(mocks.toast).toHaveBeenCalledTimes(1);
    expect(audio.contextos).toHaveLength(0);
  });

  it("usa webkitAudioContext quando AudioContext nao existe", async () => {
    instalarNotification("default");
    vi.stubGlobal("webkitAudioContext", window.AudioContext);
    vi.stubGlobal("AudioContext", undefined);
    dadosPolling(entregaAtrasada, []);
    renderHook(() => useSLANotifications());
    await avancarPolling();

    expect(audio.contextos).toHaveLength(1);
  });

  it("falha na criacao do audio e ignorada em silencio", async () => {
    instalarNotification("default");
    vi.stubGlobal(
      "AudioContext",
      class {
        constructor() {
          throw new Error("audio bloqueado");
        }
      },
    );
    dadosPolling(entregaAtrasada, []);
    renderHook(() => useSLANotifications());
    await avancarPolling();

    expect(mocks.toast).toHaveBeenCalledTimes(1);
  });
});
