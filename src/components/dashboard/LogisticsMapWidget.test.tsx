/**
 * Regressao 05-09: o widget do dashboard chamava `useMapWeatherSync()` e
 * descartava o retorno (nenhuma ocorrencia de `riskZones` no arquivo), pagando
 * um SELECT em `risk_zones` + um canal realtime de INSERT por aba aberta sem
 * desenhar nada. A tabela tem 0 linhas e nenhum produtor (so policy de SELECT),
 * entao o consumo era custo puro. Este teste tranca a remocao.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";

const { fromMock, channelMock, removeChannelMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  channelMock: vi.fn(),
  removeChannelMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      fromMock(table);
      return {
        select: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      };
    },
    channel: (name: string) => {
      channelMock(name);
      const canal = {
        on: vi.fn(() => canal),
        subscribe: vi.fn(() => canal),
      };
      return canal;
    },
    removeChannel: removeChannelMock,
    functions: { invoke: vi.fn() },
  },
}));

vi.mock("@/hooks/logistics/useUnifiedTracking", () => ({
  useUnifiedTracking: () => ({ allShipments: [], isLoading: true }),
}));

vi.mock("@/hooks/logistics/useBiometricAnomalies", () => ({
  useBiometricAnomalies: () => ({ data: [] }),
}));

vi.mock("react-map-gl/maplibre", () => {
  const Stub = ({ children }: { children?: React.ReactNode }) =>
    children ?? null;
  return {
    default: Stub,
    Map: Stub,
    Marker: Stub,
    Source: Stub,
    Layer: Stub,
    NavigationControl: Stub,
    FullscreenControl: Stub,
    ScaleControl: Stub,
    GeolocateControl: Stub,
  };
});

vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));

import { LogisticsMapWidget } from "./LogisticsMapWidget";

describe("LogisticsMapWidget — sem assinatura morta de risk_zones", () => {
  beforeEach(() => {
    fromMock.mockClear();
    channelMock.mockClear();
    removeChannelMock.mockClear();
  });

  it("nao consulta a tabela risk_zones ao montar", () => {
    render(<LogisticsMapWidget />);
    expect(fromMock.mock.calls.map(([t]) => t)).not.toContain("risk_zones");
  });

  it("nao abre canal realtime de zonas de risco ao montar", () => {
    render(<LogisticsMapWidget />);
    const nomes = channelMock.mock.calls.map(([n]) => String(n));
    expect(nomes.filter((n) => n.includes("risk-zones"))).toHaveLength(0);
  });
});
