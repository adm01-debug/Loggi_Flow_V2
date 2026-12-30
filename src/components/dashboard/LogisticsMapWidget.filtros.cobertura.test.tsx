import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import type { UnifiedShipment } from "@/hooks/logistics/useUnifiedTracking";

const h = vi.hoisted(() => ({
  tracking: { allShipments: [] as unknown[], isLoading: false },
  anomalias: [] as unknown[],
  toastInfo: vi.fn(),
}));

vi.mock("@/hooks/logistics/useUnifiedTracking", () => ({
  useUnifiedTracking: () => h.tracking,
}));
vi.mock("@/hooks/logistics/useBiometricAnomalies", () => ({
  useBiometricAnomalies: () => ({ data: h.anomalias }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));
vi.mock("sonner", () => ({
  toast: { info: h.toastInfo, success: vi.fn(), error: vi.fn() },
}));
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("../map/TacticalTerminal", () => ({ TacticalTerminal: () => null }));
vi.mock("../map/CinematicHUD", () => ({ CinematicHUD: () => null }));
vi.mock("../map/MapIntelligenceOverlay", () => ({
  MapIntelligenceOverlay: () => null,
}));
vi.mock("../map/AnomalyList", () => ({ AnomalyList: () => null }));
vi.mock("./MissionDetail", () => ({ MissionDetail: () => null }));
vi.mock("./PerformanceChart", () => ({ PerformanceChart: () => null }));

vi.mock("@/components/ui/slider", () => ({
  Slider: ({ onValueChange }: { onValueChange: (v: number[]) => void }) => (
    <button onClick={() => onValueChange([8, 12])}>definir-faixa</button>
  ),
}));

vi.mock("framer-motion", async (importOriginal) => {
  const real = await importOriginal<typeof import("framer-motion")>();
  const Div = ({
    children,
    className,
  }: {
    children?: React.ReactNode;
    className?: string;
  }) => <div className={className}>{children}</div>;
  const motion = new Proxy(real.motion, {
    get: (alvo, prop) => (prop === "div" ? Div : Reflect.get(alvo, prop)),
  });
  return {
    ...real,
    motion,
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => (
      <>{children}</>
    ),
  };
});

vi.mock("react-map-gl/maplibre", () => {
  const MapaMock = (props: {
    latitude: number;
    longitude: number;
    zoom: number;
    mapStyle: unknown;
    onMove: (e: { viewState: unknown }) => void;
    children?: React.ReactNode;
  }) => {
    return (
      <div
        data-testid="mapa"
        data-lat={props.latitude}
        data-lng={props.longitude}
        data-zoom={props.zoom}
        data-estilo={
          typeof props.mapStyle === "string" ? "url" : "objeto-satelite"
        }
      >
        <button
          onClick={() =>
            props.onMove({
              viewState: { latitude: -10, longitude: -50, zoom: 7 },
            })
          }
        >
          mover-mapa
        </button>
        {props.children}
      </div>
    );
  };
  const Marker = ({
    latitude,
    longitude,
    onClick,
    children,
  }: {
    latitude: number;
    longitude: number;
    onClick: (e: { originalEvent: { stopPropagation: () => void } }) => void;
    children?: React.ReactNode;
  }) => (
    <div data-testid="marcador" data-pos={`${latitude},${longitude}`}>
      <button
        onClick={() => onClick({ originalEvent: { stopPropagation: vi.fn() } })}
      >
        {`clicar-marcador-${latitude}`}
      </button>
      {children}
    </div>
  );
  const Source = ({
    id,
    data,
    children,
  }: {
    id: string;
    data?: unknown;
    children?: React.ReactNode;
  }) => (
    <div data-testid={`source-${id}`} data-geo={JSON.stringify(data ?? null)}>
      {children}
    </div>
  );
  const Stub = () => null;
  return {
    default: MapaMock,
    Map: MapaMock,
    Marker,
    Source,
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

const lista = () => screen.getAllByRole("button", { name: /N-/ });
const numeros = () =>
  lista().map((b) => within(b).getByText(/^N-/).textContent);

const DADOS = [
  envio({ id: "1", status: "em_transito", statusLabel: "Em Trânsito" }),
  envio({
    id: "2",
    status: "entregue",
    cliente: "Maria",
    transportadora: "Jadlog",
  }),
  envio({ id: "3", atrasado: true, diasAtraso: 3, tipo: "coleta" }),
  envio({ id: "4", status: "ocorrencia" }),
  envio({ id: "5", status: "pronto_despacho", valorFrete: 900 }),
  envio({ id: "6", coordinates: undefined }),
];

describe("LogisticsMapWidget - lista, busca e filtros", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.tracking = { allShipments: DADOS, isLoading: false };
    h.anomalias = [];
  });

  it("mostra skeleton e nada do painel enquanto carrega", () => {
    h.tracking = { allShipments: [], isLoading: true };
    render(<LogisticsMapWidget />);
    expect(screen.queryByText("Nexus Tracking Core")).toBeNull();
  });

  it("lista só remessas com coordenadas e conta ativos/filtrados", () => {
    render(<LogisticsMapWidget />);
    expect(numeros()).toEqual(["N-1", "N-2", "N-3", "N-4", "N-5"]);
    expect(screen.getByText("Ativos").nextElementSibling).toHaveTextContent(
      "1",
    );
    expect(screen.getByText("Filtrados").nextElementSibling).toHaveTextContent(
      "5",
    );
    expect(screen.getAllByTestId("marcador")).toHaveLength(5);
  });

  it("mostra estado vazio sem remessas", () => {
    h.tracking = { allShipments: [], isLoading: false };
    render(<LogisticsMapWidget />);
    expect(screen.getByText("Nenhuma remessa encontrada")).toBeInTheDocument();
    expect(screen.queryAllByTestId("marcador")).toHaveLength(0);
  });

  it("limita a lista lateral a 10 itens", () => {
    h.tracking = {
      allShipments: Array.from({ length: 12 }, (_, i) =>
        envio({ id: String(i + 10) }),
      ),
      isLoading: false,
    };
    render(<LogisticsMapWidget />);
    expect(lista()).toHaveLength(10);
    expect(screen.getByText("Filtrados").nextElementSibling).toHaveTextContent(
      "12",
    );
  });

  it("busca por número, cliente e transportadora (sem diferenciar caixa)", () => {
    render(<LogisticsMapWidget />);
    const busca = screen.getByPlaceholderText("BUSCAR REMESSA...");
    fireEvent.change(busca, { target: { value: "n-3" } });
    expect(numeros()).toEqual(["N-3"]);
    fireEvent.change(busca, { target: { value: "MARIA" } });
    expect(numeros()).toEqual(["N-2"]);
    fireEvent.change(busca, { target: { value: "jadlog" } });
    expect(numeros()).toEqual(["N-2"]);
    fireEvent.change(busca, { target: { value: "zzz" } });
    expect(screen.getByText("Nenhuma remessa encontrada")).toBeInTheDocument();
  });

  it.each([
    ["TRÂNSITO", ["N-1"]],
    ["ATRASADOS", ["N-3"]],
    ["OK", ["N-2"]],
    ["VARIAÇÃO", ["N-3", "N-4", "N-5"]],
    ["TODOS", ["N-1", "N-2", "N-3", "N-4", "N-5"]],
  ])("filtro de status %s", (rotulo, esperado) => {
    render(<LogisticsMapWidget />);
    fireEvent.click(screen.getByText(rotulo));
    expect(numeros()).toEqual(esperado);
  });

  it("painel de camadas: filtros pendente e crítico", () => {
    render(<LogisticsMapWidget />);
    expect(screen.queryByText("Nexus Layer Engine")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Camadas/ }));
    expect(screen.getByText("Nexus Layer Engine")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pendente" }));
    expect(numeros()).toEqual(["N-3", "N-5"]);
    fireEvent.click(screen.getByRole("button", { name: "Crítico" }));
    expect(numeros()).toEqual(["N-4"]);
    fireEvent.click(screen.getByRole("button", { name: "Global" }));
    expect(numeros()).toHaveLength(5);
  });

  it("painel de camadas: filtro por tipo de fluxo", () => {
    render(<LogisticsMapWidget />);
    fireEvent.click(screen.getByRole("button", { name: /Camadas/ }));
    fireEvent.click(screen.getByRole("button", { name: "coleta" }));
    expect(numeros()).toEqual(["N-3"]);
    fireEvent.click(screen.getByRole("button", { name: "entrega" }));
    expect(numeros()).toEqual(["N-1", "N-2", "N-4", "N-5"]);
    fireEvent.click(screen.getByRole("button", { name: "Tudo" }));
    expect(numeros()).toHaveLength(5);
  });

  it("fecha o painel de camadas pelo X e pelo botão Camadas", () => {
    render(<LogisticsMapWidget />);
    const camadas = screen.getByRole("button", { name: /Camadas/ });
    fireEvent.click(camadas);
    const titulo = screen.getByText("Nexus Layer Engine");
    fireEvent.click(
      within(titulo.parentElement as HTMLElement).getByRole("button"),
    );
    expect(screen.queryByText("Nexus Layer Engine")).toBeNull();
    fireEvent.click(camadas);
    fireEvent.click(camadas);
    expect(screen.queryByText("Nexus Layer Engine")).toBeNull();
  });

  it("time-travel filtra pela hora da previsão (sem previsão conta como 12h)", () => {
    h.tracking = {
      allShipments: [
        envio({ id: "1", previsao: AT(9) }),
        envio({ id: "2", previsao: AT(20) }),
        envio({ id: "3", previsao: null }),
      ],
      isLoading: false,
    };
    render(<LogisticsMapWidget />);
    expect(screen.getByText("0h - 24h")).toBeInTheDocument();
    fireEvent.click(screen.getByText("definir-faixa"));
    expect(screen.getByText("8h - 12h")).toBeInTheDocument();
    expect(numeros()).toEqual(["N-1", "N-3"]);
  });

  it("alterna o estilo do mapa entre tático e satélite", () => {
    render(<LogisticsMapWidget />);
    expect(screen.getByTestId("mapa")).toHaveAttribute("data-estilo", "url");
    fireEvent.click(screen.getByRole("button", { name: /Satélite/ }));
    expect(screen.getByTestId("mapa")).toHaveAttribute(
      "data-estilo",
      "objeto-satelite",
    );
    fireEvent.click(screen.getByRole("button", { name: /Tático/ }));
    expect(screen.getByTestId("mapa")).toHaveAttribute("data-estilo", "url");
  });

  it("E041: Auto-Otimizar fica escondido enquanto nao houver roteirizador", () => {
    render(<LogisticsMapWidget />);
    // D22: sem provedor de roteirizacao integrado, o botao nao aparece - antes
    // ele existia e so mostrava um toast dizendo que faltava o provedor.
    expect(
      screen.queryByRole("button", { name: /Auto-Otimizar/ }),
    ).not.toBeInTheDocument();
  });

  it("camada de alerta de variação inclui só remessas atrasadas ou com >2 dias, com severidade", () => {
    h.tracking = {
      allShipments: [
        envio({ id: "1" }),
        envio({ id: "2", atrasado: true, diasAtraso: 3 }),
        envio({ id: "3", atrasado: true, diasAtraso: 6 }),
        envio({ id: "4", diasAtraso: 4 }),
        envio({
          id: "5",
          atrasado: true,
          diasAtraso: 9,
          coordinates: undefined,
        }),
      ],
      isLoading: false,
    };
    render(<LogisticsMapWidget />);
    const geo = JSON.parse(
      screen.getByTestId("source-variation-alerts").getAttribute("data-geo")!,
    );
    expect(geo.type).toBe("FeatureCollection");
    expect(
      geo.features.map((f: { properties: unknown }) => f.properties),
    ).toEqual([
      { severity: "warning", dias: 3 },
      { severity: "critical", dias: 6 },
      { severity: "warning", dias: 4 },
    ]);
    expect(geo.features[0].geometry.coordinates).toEqual([-46, -23.02]);
    expect(screen.getByTestId("source-terrain-dem")).toBeInTheDocument();
    expect(screen.queryByTestId("source-delays-heatmap")).toBeNull();
    expect(screen.queryByTestId("source-route")).toBeNull();
  });
});
