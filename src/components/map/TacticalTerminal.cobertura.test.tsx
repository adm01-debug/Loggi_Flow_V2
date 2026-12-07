import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";

const h = vi.hoisted(() => {
  const state = {
    result: { data: [] as unknown, error: null as unknown },
    insertHandler: undefined as (() => void) | undefined,
  };
  const limit = vi.fn(() => Promise.resolve(state.result));
  const order = vi.fn(() => ({ limit }));
  const select = vi.fn(() => ({ order }));
  const from = vi.fn(() => ({ select }));
  const canal = {
    on: vi.fn(),
    subscribe: vi.fn(),
  };
  canal.on.mockImplementation(
    (_evt: string, _filtro: unknown, cb: () => void) => {
      state.insertHandler = cb;
      return canal;
    },
  );
  canal.subscribe.mockImplementation(() => canal);
  const channel = vi.fn(() => canal);
  const removeChannel = vi.fn();
  return { state, limit, order, select, from, canal, channel, removeChannel };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: h.from,
    channel: h.channel,
    removeChannel: h.removeChannel,
  },
}));

// Mantém o framer-motion real (o Button usa motion.span) e troca só o
// motion.div do painel por um div comum, sem animação de entrada/saída.
vi.mock("framer-motion", async (importOriginal) => {
  const real = await importOriginal<typeof import("framer-motion")>();
  const PainelSimples = ({
    children,
    className,
  }: {
    children?: React.ReactNode;
    className?: string;
  }) => <div className={className}>{children}</div>;
  // real.motion é um Proxy: espalhar perderia motion.span/path do Button.
  const motion = new Proxy(real.motion, {
    get: (alvo, prop) =>
      prop === "div" ? PainelSimples : Reflect.get(alvo, prop),
  });
  return {
    ...real,
    motion,
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => (
      <>{children}</>
    ),
  };
});

import { TacticalTerminal } from "./TacticalTerminal";

const log = (id: string, type: string, message: string, extra = {}) => ({
  id,
  type,
  message,
  created_at: "2026-12-07T10:00:00Z",
  ...extra,
});

async function montar() {
  render(<TacticalTerminal />);
  // O fetch inicial dispara num setTimeout(0).
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
}

describe("TacticalTerminal", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    h.state.result = { data: [], error: null };
    h.state.insertHandler = undefined;
    h.from.mockClear();
    h.select.mockClear();
    h.order.mockClear();
    h.limit.mockClear();
    h.channel.mockClear();
    h.removeChannel.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("começa fechado, só com o botão do terminal", async () => {
    await montar();
    expect(
      screen.getByRole("button", { name: /Terminal_v4/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Nexus_Tactical_Terminal")).toBeNull();
  });

  it("busca os 50 logs mais recentes de nexus_tactical_logs", async () => {
    await montar();
    expect(h.from).toHaveBeenCalledWith("nexus_tactical_logs");
    expect(h.select).toHaveBeenCalledWith("*");
    expect(h.order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(h.limit).toHaveBeenCalledWith(50);
  });

  it("abre o terminal e lista as entradas em ordem cronológica", async () => {
    h.state.result = {
      data: [log("2", "GPS", "mais recente"), log("1", "SYS", "mais antiga")],
      error: null,
    };
    await montar();
    fireEvent.click(screen.getByRole("button", { name: /Terminal_v4/ }));

    expect(screen.getByText("Nexus_Tactical_Terminal")).toBeInTheDocument();
    const mensagens = screen
      .getAllByText(/mais (recente|antiga)/)
      .map((el) => el.textContent);
    expect(mensagens).toEqual(["mais antiga", "mais recente"]);
    expect(screen.getByText("GPS")).toBeInTheDocument();
    expect(screen.getByText("SYS")).toBeInTheDocument();
  });

  it("fecha o terminal ao clicar de novo no botão", async () => {
    await montar();
    const botao = screen.getByRole("button", { name: /Terminal_v4/ });
    fireEvent.click(botao);
    expect(screen.getByText("Nexus_Tactical_Terminal")).toBeInTheDocument();
    fireEvent.click(botao);
    expect(screen.queryByText("Nexus_Tactical_Terminal")).toBeNull();
  });

  it("não lista nada quando a consulta devolve erro", async () => {
    h.state.result = {
      data: [log("1", "GPS", "não deve aparecer")],
      error: { message: "falhou" },
    };
    await montar();
    fireEvent.click(screen.getByRole("button", { name: /Terminal_v4/ }));
    expect(screen.queryByText("não deve aparecer")).toBeNull();
    expect(screen.getByText("Nexus_Tactical_Terminal")).toBeInTheDocument();
  });

  it("assina INSERT em nexus_tactical_logs e refaz a busca ao receber evento", async () => {
    await montar();
    expect(h.channel).toHaveBeenCalledWith("tactical-logs");
    expect(h.canal.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "nexus_tactical_logs" },
      expect.any(Function),
    );
    expect(h.canal.subscribe).toHaveBeenCalled();

    const antes = h.limit.mock.calls.length;
    h.state.result = {
      data: [log("9", "ALERTA", "log novo via realtime")],
      error: null,
    };
    await act(async () => {
      h.state.insertHandler?.();
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(h.limit.mock.calls).toHaveLength(antes + 1);

    fireEvent.click(screen.getByRole("button", { name: /Terminal_v4/ }));
    expect(screen.getByText("log novo via realtime")).toBeInTheDocument();
  });

  it("remove o canal e cancela o fetch pendente ao desmontar", () => {
    const { unmount } = render(<TacticalTerminal />);
    unmount();
    expect(h.removeChannel).toHaveBeenCalledWith(h.canal);
    // O fetch inicial ainda não tinha disparado: foi cancelado no cleanup.
    vi.advanceTimersByTime(10);
    expect(h.limit).not.toHaveBeenCalled();
  });

  it("rola o painel até o fim quando chegam entradas com o terminal aberto", async () => {
    await montar();
    fireEvent.click(screen.getByRole("button", { name: /Terminal_v4/ }));
    const altura = vi
      .spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockReturnValue(480);
    h.state.result = { data: [log("1", "SYS", "linha")], error: null };
    await act(async () => {
      h.state.insertHandler?.();
      await vi.advanceTimersByTimeAsync(1);
    });
    const painel = screen.getByText("linha").closest(".overflow-y-auto");
    expect(painel).not.toBeNull();
    expect((painel as HTMLElement).scrollTop).toBe(480);
    altura.mockRestore();
  });

  it("rola até o fim ao abrir o terminal com logs já carregados", async () => {
    h.state.result = { data: [log("1", "SYS", "linha")], error: null };
    await montar();
    const altura = vi
      .spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockReturnValue(480);
    fireEvent.click(screen.getByRole("button", { name: /Terminal_v4/ }));
    const painel = screen.getByText("linha").closest(".overflow-y-auto");
    expect(painel).not.toBeNull();
    expect((painel as HTMLElement).scrollTop).toBe(480);
    altura.mockRestore();
  });
});
