import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Tela e hook reais: so o banco, a edge function e o mapa sao simulados.
const h = vi.hoisted(() => ({
  invoke: vi.fn(),
  insert: vi.fn(),
  historico: {} as Record<string, unknown[]>,
  flagLigada: true,
}));

vi.mock("@/integrations/supabase/client", () => {
  const COLETAS = ["ORD-1", "ORD-2"].map((codigo) => ({
    id: codigo,
    numero_coleta: codigo,
    codigo_rastreamento: codigo,
    fornecedor: { razao_social: codigo },
  }));
  const criar = () => {
    let pedido = "";
    const b: Record<string, unknown> = {};
    for (const m of ["select", "is", "not"]) b[m] = () => b;
    b.eq = (coluna: string, valor: string) => {
      if (coluna === "lalamove_order_id") pedido = valor;
      return b;
    };
    b.order = () =>
      Object.assign(
        Promise.resolve({ data: h.historico[pedido] ?? [], error: null }),
        b,
      );
    b.limit = () => Promise.resolve({ data: COLETAS, error: null });
    b.insert = h.insert;
    return b;
  };
  return {
    supabase: { from: () => criar(), functions: { invoke: h.invoke } },
  };
});

vi.mock("@/hooks/data/useRealtime", () => ({ useRealtime: () => undefined }));

vi.mock("@/hooks/security/useFeatureFlags", () => {
  const ligada = [{ key: "realtime-tracking-lalamove", is_enabled: true }];
  const desligada = [{ key: "realtime-tracking-lalamove", is_enabled: false }];
  return {
    useFeatureFlags: () => ({
      flags: h.flagLigada ? ligada : desligada,
      isLoading: false,
    }),
  };
});

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock("react-map-gl/maplibre", () => ({
  // Como o mapa real, o centro so e lido na montagem.
  default: function Mapa({
    initialViewState,
    workerUrl,
    children,
  }: {
    initialViewState: { latitude: number; longitude: number };
    workerUrl?: string;
    children?: React.ReactNode;
  }) {
    const [centro] = React.useState(initialViewState);
    return (
      <div
        data-testid="mapa"
        data-centro={`${centro.latitude},${centro.longitude}`}
        data-worker={workerUrl}
      >
        {children}
      </div>
    );
  },
  Marker: () => <div data-testid="marcador" />,
  NavigationControl: () => null,
  Layer: () => null,
  Source: ({ data }: { data: { geometry: { coordinates: number[][] } } }) => (
    <div data-testid="trajeto">{JSON.stringify(data.geometry.coordinates)}</div>
  ),
}));

// Select nativo no lugar do Radix: jsdom nao abre o portal do Radix.
vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children?: React.ReactNode;
  }) => (
    <select
      aria-label="pedido"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
    >
      <option value="">-</option>
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  SelectItem: ({
    value,
    children,
  }: {
    value: string;
    children?: React.ReactNode;
  }) => <option value={value}>{children}</option>,
}));

import RastreamentoMotorista from "./RastreamentoMotorista";

type Corpo = { body: { action: string; orderId: string } };

const detalhes = (pedido: string) => ({
  data: {
    data: {
      orderId: pedido,
      driverId: `motorista-${pedido}`,
      shareLink: "",
      status: "em_rota",
      distance: { value: "1", unit: "km" },
      stops: [
        {
          coordinates: { lat: "-23.5", lng: "-46.6" },
          address: `Rua de ${pedido}`,
          name: "",
          phone: "",
        },
      ],
    },
  },
  error: null,
});

const posicao = (lat: number, lng: number) => ({
  data: {
    data: {
      driverId: "d",
      name: "Motorista",
      phone: "",
      plateNumber: "",
      photo: "",
      coordinates: {
        lat: String(lat),
        lng: String(lng),
        updatedAt: "2026-12-26T12:00:00.000Z",
      },
    },
  },
  error: null,
});

const gravado = (id: string, latitude: number, longitude: number) => ({
  id,
  latitude,
  longitude,
  recorded_at: `2026-12-25T10:0${id}:00.000Z`,
});

const avancar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

async function abrir(pedido: string) {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <RastreamentoMotorista />
    </QueryClientProvider>,
  );
  await avancar(10);
  await escolher(pedido);
}

async function escolher(pedido: string) {
  fireEvent.change(screen.getByLabelText("pedido"), {
    target: { value: pedido },
  });
  await avancar(10);
}

const consultas = (pedido?: string) =>
  h.invoke.mock.calls.filter(
    ([, opcoes]) => !pedido || (opcoes as Corpo).body.orderId === pedido,
  ).length;

describe("RastreamentoMotorista — trajeto, falha e parada", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    h.flagLigada = true;
    h.historico = {};
    h.insert.mockResolvedValue({ error: null });
    h.invoke.mockImplementation(async (_nome: string, { body }: Corpo) =>
      body.action === "getOrderDetails"
        ? detalhes(body.orderId)
        : posicao(-23.51, -46.61),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("com o rastreio desligado, mostra o histórico gravado e o trajeto sem os pontos 0,0", async () => {
    h.flagLigada = false;
    h.historico["ORD-1"] = [
      gravado("1", -23.1, -46.1),
      gravado("2", 0, 0),
      gravado("3", -23.2, -46.2),
    ];
    await abrir("ORD-1");

    expect(screen.getByTestId("trajeto")).toHaveTextContent(
      "[[-46.1,-23.1],[-46.2,-23.2]]",
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText(/Lat: -23.20000/)).toBeInTheDocument();
    expect(screen.queryByTestId("marcador")).toBeNull();
    expect(h.invoke).not.toHaveBeenCalled();
  });

  it("a posição gravada durante o rastreio entra na lista e no trajeto", async () => {
    h.historico["ORD-1"] = [gravado("1", -23.1, -46.1)];
    await abrir("ORD-1");

    expect(screen.getByTestId("marcador")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByTestId("trajeto")).toHaveTextContent(
      "[-46.1,-23.1],[-46.61,-23.51]",
    );
  });

  it("o mapa recebe o worker do maplibre emitido pelo build", async () => {
    await abrir("ORD-1");

    expect(screen.getByTestId("mapa").dataset.worker).toContain(
      "maplibre-gl-worker",
    );
  });

  it("a posição ao vivo recentraliza o mapa aberto com o histórico", async () => {
    let responder!: (v: unknown) => void;
    h.historico["ORD-1"] = [gravado("1", -23.1, -46.1)];
    h.invoke.mockImplementation((_nome: string, { body }: Corpo) =>
      body.action === "getOrderDetails"
        ? Promise.resolve(detalhes(body.orderId))
        : new Promise((resolve) => (responder = resolve)),
    );
    await abrir("ORD-1");
    expect(screen.getByTestId("mapa").dataset.centro).toBe("-23.1,-46.1");

    await act(async () => {
      responder(posicao(-23.42, -46.45));
    });

    expect(screen.getByTestId("mapa").dataset.centro).toBe("-23.42,-46.45");
  });

  it("posição já gravada não volta ao trajeto quando o relógio do PC está adiantado", async () => {
    vi.setSystemTime(new Date("2026-12-26T12:01:30.000Z"));
    // Sem gravacao nova: o que aparece alem do historico vem so da sessao.
    h.insert.mockResolvedValue({ error: new Error("sem gravar") });
    h.historico["ORD-1"] = [
      {
        ...gravado("1", -23.51, -46.61),
        recorded_at: "2026-12-26T12:00:00+00:00",
      },
      {
        ...gravado("2", -23.52, -46.62),
        recorded_at: "2026-12-26T12:00:00+00:00",
      },
      // Mudança de status do webhook: sem coordenada e com o relógio dele.
      { ...gravado("3", 0, 0), recorded_at: "2026-12-26T11:59:00+00:00" },
    ];
    await abrir("ORD-1");

    expect(screen.getByTestId("trajeto").textContent).toBe(
      "[[-46.61,-23.51],[-46.62,-23.52]]",
    );
  });

  it("Tentar de novo retoma o acompanhamento quando a retomada falhou", async () => {
    await abrir("ORD-1");
    fireEvent.click(screen.getByRole("button", { name: /Parar Live/ }));
    h.invoke.mockResolvedValue({ data: null, error: new Error("502") });
    fireEvent.click(screen.getByRole("button", { name: /Iniciar Live/ }));
    await avancar(10);

    h.invoke.mockImplementation(async (_nome: string, { body }: Corpo) =>
      body.action === "getOrderDetails"
        ? detalhes(body.orderId)
        : posicao(-23.52, -46.62),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Tentar (de novo|novamente)/ }),
    );
    await avancar(10);
    const antes = consultas();
    await avancar(30000);

    expect(consultas()).toBeGreaterThanOrEqual(antes + 3);
    expect(
      screen.getByRole("button", { name: /Parar Live/ }),
    ).toBeInTheDocument();
  });

  it("falha no acompanhamento aparece na tela e o botão tenta de novo", async () => {
    await abrir("ORD-1");
    h.invoke.mockResolvedValue({ data: null, error: new Error("caiu") });
    await avancar(10000);

    expect(
      screen.getByText("Falha ao consultar o rastreio"),
    ).toBeInTheDocument();
    expect(screen.getByText("Última posição conhecida")).toBeInTheDocument();

    h.invoke.mockResolvedValue(posicao(-23.52, -46.62));
    fireEvent.click(
      screen.getByRole("button", { name: /Tentar (de novo|novamente)/ }),
    );
    await avancar(10);
    expect(screen.queryByText("Falha ao consultar o rastreio")).toBeNull();
    expect(screen.getByText("Sinal de Telemetria Ativo")).toBeInTheDocument();
  });

  it("Parar Live encerra as consultas, não religa sozinho e Iniciar Live retoma", async () => {
    await abrir("ORD-1");
    fireEvent.click(screen.getByRole("button", { name: /Parar Live/ }));
    const antes = consultas();
    await avancar(60000);

    expect(consultas()).toBe(antes);
    expect(screen.getByTestId("marcador")).toBeInTheDocument();
    expect(screen.getByText("Última posição conhecida")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Iniciar Live/ }));
    await avancar(10000);
    expect(consultas()).toBeGreaterThan(antes);
  });

  it("trocar de pedido descarta paradas e consultas do anterior", async () => {
    await abrir("ORD-1");
    expect(screen.getByText("Rua de ORD-1")).toBeInTheDocument();

    let responderAtrasado!: (v: unknown) => void;
    h.invoke.mockImplementationOnce(
      () => new Promise((resolve) => (responderAtrasado = resolve)),
    );
    await avancar(10000);
    await escolher("ORD-2");
    const doAnterior = consultas("ORD-1");
    const gravacoes = h.insert.mock.calls.length;
    await act(async () => {
      responderAtrasado(posicao(-10, -10));
    });
    await avancar(30000);

    expect(screen.getByText("Rua de ORD-2")).toBeInTheDocument();
    expect(screen.queryByText("Rua de ORD-1")).toBeNull();
    expect(consultas("ORD-1")).toBe(doAnterior);
    expect(h.insert).toHaveBeenCalledTimes(gravacoes);
    expect(screen.queryByText(/Lat: -10/)).toBeNull();
  });
});
