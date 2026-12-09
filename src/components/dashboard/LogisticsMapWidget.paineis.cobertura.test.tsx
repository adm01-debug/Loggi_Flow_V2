import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import type { UnifiedShipment } from "@/hooks/logistics/useUnifiedTracking";

const h = vi.hoisted(() => ({
  tracking: { allShipments: [] as unknown[], isLoading: false },
  anomalias: [] as unknown[],
  invoke: vi.fn(),
  toastInfo: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/hooks/logistics/useUnifiedTracking", () => ({
  useUnifiedTracking: () => h.tracking,
}));
vi.mock("@/hooks/logistics/useBiometricAnomalies", () => ({
  useBiometricAnomalies: () => ({ data: h.anomalias }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: h.invoke } },
}));
vi.mock("sonner", () => ({
  toast: { info: h.toastInfo, success: h.toastSuccess, error: h.toastError },
}));
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("../map/TacticalTerminal", () => ({ TacticalTerminal: () => null }));
vi.mock("../map/CinematicHUD", () => ({ CinematicHUD: () => null }));
vi.mock("../map/MapIntelligenceOverlay", () => ({
  MapIntelligenceOverlay: () => null,
}));
vi.mock("@/components/ui/slider", () => ({ Slider: () => null }));

vi.mock("../map/AnomalyList", () => ({
  AnomalyList: ({
    anomalies,
    onClose,
    onAction,
  }: {
    anomalies: { id: string }[];
    onClose: () => void;
    onAction: (id: string) => void;
  }) => (
    <div data-testid="lista-anomalias">
      {anomalies.map((a) => (
        <button key={a.id} onClick={() => onAction(a.id)}>
          {`acao-${a.id}`}
        </button>
      ))}
      <button onClick={onClose}>fechar-anomalias</button>
    </div>
  ),
}));

vi.mock("./MissionDetail", () => ({
  MissionDetail: ({
    shipment,
    onOpenBitrix,
  }: {
    shipment: { numero: string };
    onOpenBitrix: () => void;
  }) => (
    <div data-testid="missao">
      <span>{`detalhe ${shipment.numero}`}</span>
      <button onClick={onOpenBitrix}>abrir-bitrix</button>
    </div>
  ),
}));

vi.mock("./PerformanceChart", () => ({
  PerformanceChart: ({ data }: { data: unknown }) => (
    <div data-testid="grafico" data-bins={JSON.stringify(data)} />
  ),
}));

vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("framer-motion")>()),
  AnimatePresence: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
}));

vi.mock("react-map-gl/maplibre", () => {
  const Wrap = ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  );
  const Marker = ({
    latitude,
    children,
  }: {
    latitude: number;
    children?: React.ReactNode;
  }) => <div data-testid={`marcador-${latitude}`}>{children}</div>;
  const Stub = () => null;
  return {
    default: Wrap,
    Map: Wrap,
    Marker,
    Source: Wrap,
    Layer: Stub,
    NavigationControl: Stub,
    FullscreenControl: Stub,
    ScaleControl: Stub,
    GeolocateControl: Stub,
  };
});

import { LogisticsMapWidget } from "./LogisticsMapWidget";

const AT = (h0: number) => new Date(2026, 11, 10, h0, 0).toISOString();

function envio(p: Partial<UnifiedShipment> & { id: string }): UnifiedShipment {
  return {
    numero: `N-${p.id}`,
    tipo: "entrega",
    status: "pendente",
    statusLabel: "Pendente",
    statusColor: "gray",
    origem: "SP",
    destino: "RJ",
    transportadora: "Rodonaves",
    transportadoraId: null,
    previsao: null,
    dataEfetiva: null,
    codigoRastreamento: null,
    nfRemessa: null,
    valorFrete: null,
    cliente: "Cliente X",
    atrasado: false,
    diasAtraso: 0,
    events: [],
    coordinates: { lat: -23 - Number(p.id) / 100, lng: -46 },
    ...p,
  };
}

describe("LogisticsMapWidget - painel de performance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.anomalias = [];
  });

  it("calcula totais, taxa de conclusão e atrasos", () => {
    h.tracking = {
      allShipments: [
        envio({ id: "1", status: "entregue" }),
        envio({ id: "2", status: "coletado" }),
        envio({ id: "3", atrasado: true }),
        envio({ id: "4", atrasado: true, status: "em_transito" }),
      ],
      isLoading: false,
    };
    render(<LogisticsMapWidget />);
    expect(screen.queryByText("Nexus Performance Engine")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Performance/ }));

    expect(screen.getByText("Nexus Performance Engine")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText(/2\s+concluídos de 4/)).toBeInTheDocument();
    expect(screen.getByText("operações fora do prazo")).toBeInTheDocument();
    const atrasos =
      screen.getByText("Atrasos").parentElement?.nextElementSibling;
    expect(atrasos).toHaveTextContent("2");
  });

  it("mostra traço na taxa de conclusão quando não há remessas", () => {
    h.tracking = { allShipments: [], isLoading: false };
    render(<LogisticsMapWidget />);
    fireEvent.click(screen.getByRole("button", { name: /Performance/ }));
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText(/0\s+concluídos de 0/)).toBeInTheDocument();
  });

  it("agrupa a vazão por faixa de hora e conta atrasos por faixa", () => {
    h.tracking = {
      allShipments: [
        envio({ id: "1", previsao: AT(12) }),
        envio({ id: "2", previsao: AT(12), atrasado: true }),
        envio({ id: "3", previsao: AT(8) }),
        envio({ id: "4", previsao: AT(5), atrasado: true }), // sem faixa exata
        envio({ id: "5", previsao: null }), // sem previsão = 12h
      ],
      isLoading: false,
    };
    render(<LogisticsMapWidget />);
    fireEvent.click(screen.getByRole("button", { name: /Performance/ }));
    const bins = JSON.parse(
      screen.getByTestId("grafico").getAttribute("data-bins")!,
    ) as { name: string; v: number; c: number }[];
    const por = Object.fromEntries(bins.map((b) => [b.name, [b.v, b.c]]));
    expect(bins.map((b) => b.name)).toEqual([
      "00h",
      "04h",
      "08h",
      "12h",
      "16h",
      "20h",
      "23h",
    ]);
    expect(por["12h"]).toEqual([3, 1]);
    expect(por["08h"]).toEqual([1, 0]);
    // Hora sem faixa própria cai na última (23h).
    expect(por["23h"]).toEqual([1, 1]);
  });

  it("fecha o painel pelo X", () => {
    h.tracking = { allShipments: [envio({ id: "1" })], isLoading: false };
    render(<LogisticsMapWidget />);
    fireEvent.click(screen.getByRole("button", { name: /Performance/ }));
    const titulo = screen.getByText("Nexus Performance Engine");
    fireEvent.click(
      within(titulo.parentElement!.parentElement as HTMLElement).getByRole(
        "button",
      ),
    );
    expect(screen.queryByText("Nexus Performance Engine")).toBeNull();
  });
});

describe("LogisticsMapWidget - exportar logs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0));
    h.anomalias = [];
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("gera o CSV só com remessas dentro da faixa e baixa com nome datado", () => {
    h.tracking = {
      allShipments: [
        envio({ id: "1", numero: "AAA", previsao: AT(10), valorFrete: 120 }),
        envio({ id: "2", numero: "BBB", previsao: null }),
      ],
      isLoading: false,
    };
    const cliques: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      cliques.push(this);
    });
    render(<LogisticsMapWidget />);
    const botao = screen.getByRole("button", { name: /Exportar Logs/ });
    fireEvent.click(botao);
    expect(botao).toBeDisabled();
    expect(cliques).toHaveLength(0);

    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(botao).toBeEnabled();
    expect(cliques).toHaveLength(1);
    const link = cliques[0];
    expect(link.getAttribute("download")).toBe(
      "nexus_tactical_log_2026-12-07.csv",
    );
    const csv = decodeURI(link.getAttribute("href")!);
    expect(csv).toContain(
      "data:text/csv;charset=utf-8,ID,Numero,Status,Tipo,ValorFrete,Previsao",
    );
    expect(csv).toContain(`1,AAA,pendente,entrega,120,${AT(10)}`);
    expect(csv).toContain("2,BBB,pendente,entrega,0,");
    expect(h.toastSuccess).toHaveBeenCalledWith(
      "Relatório Tático Nexus Gerado (CSV)!",
    );
    expect(document.querySelector("a[download]")).toBeNull();
  });
});

describe("LogisticsMapWidget - anomalias", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.tracking = { allShipments: [envio({ id: "1" })], isLoading: false };
    h.anomalias = [
      { id: "a1", level: "crit", vehicle_id: "V-1" },
      { id: "a2", level: "info", vehicle_id: "" },
    ];
  });

  it("mostra a contagem no botão e abre/fecha a lista", () => {
    render(<LogisticsMapWidget />);
    expect(screen.queryByTestId("lista-anomalias")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Anomalias (2)" }));
    expect(screen.getByTestId("lista-anomalias")).toBeInTheDocument();
    fireEvent.click(screen.getByText("fechar-anomalias"));
    expect(screen.queryByTestId("lista-anomalias")).toBeNull();
  });

  it("reinicia o gateway OBD do veículo e avisa o sucesso", async () => {
    h.invoke.mockResolvedValue({ error: null });
    render(<LogisticsMapWidget />);
    fireEvent.click(screen.getByRole("button", { name: /Anomalias/ }));
    await act(async () => {
      fireEvent.click(screen.getByText("acao-a1"));
    });
    expect(h.invoke).toHaveBeenCalledWith("execute-protocol", {
      body: { vehicle_id: "V-1", protocol_name: "REBOOT_OBD_GATEWAY" },
    });
    expect(h.toastSuccess).toHaveBeenCalledWith(
      "Protocolo REBOOT_OBD_GATEWAY executado com sucesso!",
    );
  });

  it("mostra o erro devolvido pela edge function", async () => {
    h.invoke.mockResolvedValue({ error: { message: "gateway offline" } });
    render(<LogisticsMapWidget />);
    fireEvent.click(screen.getByRole("button", { name: /Anomalias/ }));
    await act(async () => {
      fireEvent.click(screen.getByText("acao-a1"));
    });
    expect(h.toastError).toHaveBeenCalledWith(
      "Erro ao executar protocolo: gateway offline",
    );
    expect(h.toastSuccess).not.toHaveBeenCalled();
  });

  it("não chama a edge function quando a anomalia não tem veículo", async () => {
    render(<LogisticsMapWidget />);
    fireEvent.click(screen.getByRole("button", { name: /Anomalias/ }));
    await act(async () => {
      fireEvent.click(screen.getByText("acao-a2"));
    });
    expect(h.invoke).not.toHaveBeenCalled();
    expect(h.toastError).toHaveBeenCalledWith(
      "Anomalia sem veículo associado: protocolo não executado.",
    );
  });
});

describe("LogisticsMapWidget - missão e marcadores", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.anomalias = [];
    h.tracking = {
      allShipments: [
        envio({ id: "1", atrasado: true, cliente: null }),
        envio({ id: "2", valorFrete: 800, status: "em_transito" }),
        envio({ id: "3", status: "entregue", tipo: "coleta" }),
      ],
      isLoading: false,
    };
  });

  it("o tooltip do marcador mostra atraso, variação e cliente não informado", () => {
    render(<LogisticsMapWidget />);
    const atrasado = screen.getByTestId("marcador--23.01");
    expect(within(atrasado).getByText("Atraso")).toBeInTheDocument();
    expect(
      within(atrasado).getByText("CLIENTE NÃO INFORMADO"),
    ).toBeInTheDocument();
    const caro = screen.getByTestId("marcador--23.02");
    expect(within(caro).getByText("Variação")).toBeInTheDocument();
    expect(within(caro).queryByText("Atraso")).toBeNull();
    const normal = screen.getByTestId("marcador--23.03");
    expect(within(normal).queryByText("Variação")).toBeNull();
  });

  it("o botão Missão do marcador seleciona a remessa e abre o dossiê dela", () => {
    render(<LogisticsMapWidget />);
    fireEvent.click(
      within(screen.getByTestId("marcador--23.02")).getByRole("button", {
        name: "Missão",
      }),
    );
    expect(screen.getByText("Dossiê de Missão")).toBeInTheDocument();
    expect(screen.getByText("detalhe N-2")).toBeInTheDocument();
    expect(screen.getByText(/Protocolo\s+N-2/)).toBeInTheDocument();
  });

  it("o ícone de info da lista seleciona a remessa e abre o dossiê", () => {
    render(<LogisticsMapWidget />);
    const item = screen.getAllByRole("button", { name: /N-2/ })[0];
    const info = within(item).getAllByRole("button")[0];
    fireEvent.click(info);
    expect(screen.getByText("Dossiê de Missão")).toBeInTheDocument();
    expect(screen.getByText("detalhe N-2")).toBeInTheDocument();
    expect(screen.getByText(/Protocolo\s+N-2/)).toBeInTheDocument();
  });

  it("Bitrix avisa e abre o site em nova aba sem opener", () => {
    const abrir = vi.spyOn(window, "open").mockImplementation(() => null);
    render(<LogisticsMapWidget />);
    const item = screen.getAllByRole("button", { name: /N-2/ })[0];
    fireEvent.click(within(item).getAllByRole("button")[0]);
    fireEvent.click(screen.getByText("abrir-bitrix"));
    expect(h.toastInfo).toHaveBeenCalledWith("Sincronizando com Bitrix24...");
    expect(abrir).toHaveBeenCalledWith(
      "https://bitrix24.com",
      "_blank",
      "noopener,noreferrer",
    );
    abrir.mockRestore();
  });
});
