import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const h = vi.hoisted(() => ({
  fromMock: vi.fn(),
  resultado: { data: [] as unknown, error: null as unknown },
  realtime: null as null | { onUpdate: () => void; onPoll: () => void },
  tracking: {} as Record<string, unknown>,
  startTracking: vi.fn(),
  stopTracking: vi.fn(),
  refetchDriverLocation: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const criar = () => {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq", "is", "not", "order"]) b[m] = () => b;
    b.limit = () => Promise.resolve(h.resultado);
    return b;
  };
  h.fromMock.mockImplementation(() => criar());
  return { supabase: { from: h.fromMock } };
});

vi.mock("@/hooks/data/useRealtime", () => ({
  useRealtime: (opts: { onUpdate: () => void; onPoll: () => void }) => {
    h.realtime = opts;
  },
}));

vi.mock("@/hooks/logistics/useLalamoveTracking", () => ({
  useLalamoveTracking: () => h.tracking,
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

vi.mock("react-map-gl/maplibre", () => {
  const Mapa = ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="mapa">{children}</div>
  );
  const Marcador = ({
    latitude,
    longitude,
  }: {
    latitude: number;
    longitude: number;
  }) => <div data-testid="marcador">{`${latitude},${longitude}`}</div>;
  return { default: Mapa, Marker: Marcador, NavigationControl: () => null };
});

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

const COLETAS = [
  {
    id: "c1",
    numero_coleta: "COL-1",
    codigo_rastreamento: "ORDEM-123456789",
    fornecedor: { razao_social: "Fornecedor Um" },
  },
  {
    id: "c2",
    numero_coleta: "COL-2",
    codigo_rastreamento: null,
    fornecedor: null,
  },
];

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <RastreamentoMotorista />
    </QueryClientProvider>,
  );
}

async function selecionarPedido() {
  const select = await screen.findByLabelText("pedido");
  await screen.findByRole("option", { name: /Fornecedor Um/ });
  fireEvent.change(select, { target: { value: "ORDEM-123456789" } });
}

describe("RastreamentoMotorista (cobertura)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.resultado = { data: COLETAS, error: null };
    h.realtime = null;
    h.startTracking = vi.fn();
    h.stopTracking = vi.fn();
    h.refetchDriverLocation = vi.fn();
    h.tracking = {
      driverLocation: null,
      orderDetails: null,
      isLoading: false,
      isTracking: false,
      rastreioAtivo: true,
      startTracking: h.startTracking,
      stopTracking: h.stopTracking,
      refetchDriverLocation: h.refetchDriverLocation,
      error: null,
      locationHistory: [],
      savedHistory: [],
      isLoadingHistory: false,
      historyError: null,
      refetchSavedHistory: vi.fn(),
    };
  });

  it("sem pedido selecionado mostra o convite e nao rastreia", async () => {
    montar();
    expect(await screen.findByText("Selecione um pedido")).toBeInTheDocument();
    expect(h.startTracking).not.toHaveBeenCalled();
    expect(h.fromMock).toHaveBeenCalledWith("coletas");
  });

  it("lista os pedidos com cliente e usa o numero da coleta como fallback", async () => {
    montar();
    expect(
      await screen.findByRole("option", { name: "#ORDEM-12 - Fornecedor Um" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "#c2 - COL-2" }),
    ).toBeInTheDocument();
  });

  it("erro na consulta de pedidos deixa a lista vazia sem quebrar a tela", async () => {
    h.resultado = { data: null, error: new Error("falha") };
    montar();
    await waitFor(() => expect(h.fromMock).toHaveBeenCalled());
    expect(await screen.findByText("Selecione um pedido")).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Fornecedor/ })).toBeNull();
  });

  it("ao selecionar pedido inicia o rastreio e mostra aguardando coordenadas", async () => {
    montar();
    await selecionarPedido();
    expect(
      await screen.findByText("Aguardando coordenadas..."),
    ).toBeInTheDocument();
    expect(screen.getByText("Aguardando motorista...")).toBeInTheDocument();
    expect(screen.getByText("Status: unknown")).toBeInTheDocument();
    expect(h.startTracking).toHaveBeenCalledTimes(1);
  });

  it("nao reinicia o rastreio quando ja esta rastreando", async () => {
    h.tracking.isTracking = true;
    montar();
    await selecionarPedido();
    expect(
      await screen.findByText("Aguardando coordenadas..."),
    ).toBeInTheDocument();
    expect(h.startTracking).not.toHaveBeenCalled();
  });

  it("com rastreio desativado nao chama startTracking e avisa o usuario", async () => {
    h.tracking.rastreioAtivo = false;
    montar();
    await selecionarPedido();
    expect(
      await screen.findByText(/Rastreamento Lalamove desativado/),
    ).toBeInTheDocument();
    expect(h.startTracking).not.toHaveBeenCalled();
  });

  it("enquanto carrega mostra o spinner e nao o mapa", async () => {
    h.tracking.isLoading = true;
    montar();
    await selecionarPedido();
    await screen.findByText("Status: unknown");
    expect(screen.queryByTestId("mapa")).toBeNull();
    expect(screen.queryByText("Aguardando coordenadas...")).toBeNull();
  });

  it("com posicao do motorista renderiza mapa, marcador, dados e timeline", async () => {
    h.tracking.driverLocation = {
      name: "Joao Motorista",
      phone: "11999990000",
      plateNumber: "ABC1D23",
      coordinates: { lat: -23.55052, lng: -46.63331 },
    };
    h.tracking.orderDetails = {
      status: "em_rota",
      stops: [
        { name: "Origem", address: "Rua A, 1" },
        { name: "", address: "Rua B, 2" },
      ],
    };
    montar();
    await selecionarPedido();
    expect(await screen.findByTestId("mapa")).toBeInTheDocument();
    expect(screen.getByTestId("marcador")).toHaveTextContent(
      "-23.55052,-46.63331",
    );
    expect(screen.getByText(/Lat: -23.55052/)).toBeInTheDocument();
    expect(screen.getByText(/Lng:\s*-46.63331/)).toBeInTheDocument();
    expect(screen.getByText("Joao Motorista")).toBeInTheDocument();
    expect(screen.getByText("11999990000")).toBeInTheDocument();
    expect(screen.getByText("Placa: ABC1D23")).toBeInTheDocument();
    expect(screen.getByText("Status: em_rota")).toBeInTheDocument();
    expect(screen.getByText("Origem")).toBeInTheDocument();
    expect(screen.getByText("Parada 2")).toBeInTheDocument();
    expect(screen.getByText("Rua B, 2")).toBeInTheDocument();
    expect(screen.queryByText("LIVE")).toBeNull();
  });

  it("motorista sem telefone e sem placa omite essas linhas", async () => {
    h.tracking.driverLocation = {
      name: "Maria",
      phone: "",
      plateNumber: "",
      coordinates: { lat: 0, lng: 0 },
    };
    montar();
    await selecionarPedido();
    expect(await screen.findByText("Maria")).toBeInTheDocument();
    expect(screen.queryByText(/Placa:/)).toBeNull();
    expect(screen.getByText("Aguardando coordenadas...")).toBeInTheDocument();
  });

  it("botao de atualizar chama a nova consulta de posicao", async () => {
    montar();
    await selecionarPedido();
    const botoes = screen.getAllByRole("button");
    fireEvent.click(botoes[botoes.length - 1]);
    expect(h.refetchDriverLocation).toHaveBeenCalledTimes(1);
  });

  it("com o rastreio em curso mostra LIVE e Parar Live encerra", async () => {
    h.tracking.isTracking = true;
    h.tracking.driverLocation = {
      name: "Joao Motorista",
      phone: "",
      plateNumber: "",
      coordinates: { lat: -23.55052, lng: -46.63331 },
    };
    montar();
    await selecionarPedido();
    expect(await screen.findByText("LIVE")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Parar Live/ }));
    expect(h.stopTracking).toHaveBeenCalledTimes(1);
  });

  it("historico gravado mostra o carregamento e o erro com nova tentativa", async () => {
    const refetchSavedHistory = vi.fn();
    h.tracking.isLoadingHistory = true;
    const { unmount } = montar();
    await selecionarPedido();
    expect(
      await screen.findByRole("status", {
        name: "Carregando posições gravadas",
      }),
    ).toBeInTheDocument();
    unmount();

    h.tracking.isLoadingHistory = false;
    h.tracking.historyError = "falha ao ler";
    h.tracking.refetchSavedHistory = refetchSavedHistory;
    montar();
    await selecionarPedido();
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Tentar (de novo|novamente)/,
      }),
    );
    expect(refetchSavedHistory).toHaveBeenCalledTimes(1);
  });

  it("evento de coleta (update ou poll) recarrega a lista de pedidos", async () => {
    montar();
    await screen.findByText("Selecione um pedido");
    const antes = h.fromMock.mock.calls.length;
    expect(h.realtime).not.toBeNull();
    await act(async () => {
      h.realtime?.onUpdate();
    });
    await waitFor(() =>
      expect(h.fromMock.mock.calls.length).toBeGreaterThan(antes),
    );
    const meio = h.fromMock.mock.calls.length;
    await act(async () => {
      h.realtime?.onPoll();
    });
    await waitFor(() =>
      expect(h.fromMock.mock.calls.length).toBeGreaterThan(meio),
    );
  });
});
