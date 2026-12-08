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

describe("LogisticsMapWidget - seleção e foco", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.tracking = { allShipments: DADOS, isLoading: false };
    h.anomalias = [];
  });

  it("clicar numa remessa da lista centraliza o mapa, desenha a rota e mostra o card", () => {
    render(<LogisticsMapWidget />);
    expect(screen.getByTestId("mapa")).toHaveAttribute("data-zoom", "4");
    fireEvent.click(lista()[2]);

    const mapa = screen.getByTestId("mapa");
    expect(mapa).toHaveAttribute("data-zoom", "12");
    expect(mapa).toHaveAttribute("data-lat", String(-23 - 3 / 100));
    expect(mapa).toHaveAttribute("data-lng", "-46");
    expect(screen.getByText("Tracking Selecionado")).toBeInTheDocument();
    expect(screen.getAllByText("N-3").length).toBeGreaterThan(1);
    expect(screen.getByTestId("source-route")).toBeInTheDocument();
  });

  it("clicar num marcador seleciona a remessa", () => {
    render(<LogisticsMapWidget />);
    fireEvent.click(screen.getByText("clicar-marcador-" + (-23 - 4 / 100)));
    expect(screen.getByText("Tracking Selecionado")).toBeInTheDocument();
    expect(screen.getByTestId("mapa")).toHaveAttribute("data-zoom", "12");
  });

  it("Limpar Foco remove seleção e rota", () => {
    render(<LogisticsMapWidget />);
    fireEvent.click(lista()[0]);
    fireEvent.click(screen.getByRole("button", { name: "Limpar Foco" }));
    expect(screen.queryByText("Tracking Selecionado")).toBeNull();
    expect(screen.queryByTestId("source-route")).toBeNull();
  });

  it("a rota liga o centro de distribuição à remessa selecionada", () => {
    render(<LogisticsMapWidget />);
    fireEvent.click(lista()[0]);
    const rota = JSON.parse(
      screen.getByTestId("source-route").getAttribute("data-geo")!,
    );
    expect(rota.geometry.type).toBe("LineString");
    expect(rota.geometry.coordinates).toHaveLength(2);
    expect(rota.geometry.coordinates[1]).toEqual([-46, -23.01]);
  });

  it("arrastar o mapa atualiza a posição exibida", () => {
    render(<LogisticsMapWidget />);
    fireEvent.click(screen.getByText("mover-mapa"));
    const mapa = screen.getByTestId("mapa");
    expect(mapa).toHaveAttribute("data-lat", "-10");
    expect(mapa).toHaveAttribute("data-lng", "-50");
    expect(mapa).toHaveAttribute("data-zoom", "7");
  });
});
