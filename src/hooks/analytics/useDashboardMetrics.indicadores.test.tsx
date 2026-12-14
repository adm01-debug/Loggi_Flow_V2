import { beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  coletasCount: 0 as number | null,
  avgCollectionTime: undefined as number | undefined,
}));

vi.mock("@/integrations/supabase/client", () => {
  const lt = () => Promise.resolve({ count: mocks.coletasCount, error: null });
  const not = () => ({ lt });
  const filtrarStatus = () => ({ not });
  const is = () => ({ in: filtrarStatus });
  const select = () => ({ is });
  return { supabase: { rpc: mocks.rpc, from: () => ({ select }) } };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/hooks/analytics/useExecutiveMetrics", () => ({
  useExecutiveMetrics: () => ({
    avgCollectionTime: { data: mocks.avgCollectionTime },
  }),
}));

import { useDashboardMetrics } from "@/hooks/analytics/useDashboardMetrics";

beforeEach(() => {
  mocks.coletasCount = 0;
  mocks.avgCollectionTime = undefined;
  mocks.rpc.mockReset();
  mocks.rpc.mockResolvedValue({
    error: null,
    data: {
      totalColetas: 2,
      coletasPendentes: 8,
      coletasEmTransito: 1,
      coletasFinalizadas: 1,
      coletasComDivergencia: 1,
      totalEntregas: 0,
      entregasPendentes: 0,
      entregasEmTransito: 0,
      entregasFinalizadas: 0,
      entregasComOcorrencia: 0,
      otifRate: 0,
      totalVolume: 0,
      valorTotalFrete: 0,
      lastSync: "2026-01-10T10:00:00Z",
    },
  });
});

describe("useDashboardMetrics — indicadores sem numero inventado", () => {
  it("sem OTIF nem tempo de coleta medido, mostra zero em vez de 92% e 36 min", async () => {
    const { result } = renderHookWithQuery(() => useDashboardMetrics());

    await waitFor(() => expect(result.current.data).toBeTruthy());

    expect(result.current.data?.taxaEntregaNoPrazo).toBe(0);
    expect(result.current.data?.tempoMedioColeta).toBe(0);
  });

  it("coletas atrasadas vem da contagem real, nao de 10% das pendentes", async () => {
    mocks.coletasCount = 4;
    const { result } = renderHookWithQuery(() => useDashboardMetrics());

    await waitFor(() => expect(result.current.data).toBeTruthy());

    expect(result.current.data?.coletasAtrasadas).toBe(4);
  });

  it("tempo medio de coleta usa a media medida quando existe", async () => {
    mocks.avgCollectionTime = 12.5;
    mocks.rpc.mockResolvedValue({
      error: null,
      data: { totalEntregas: 3, entregasFinalizadas: 3, otifRate: 88 },
    });
    const { result } = renderHookWithQuery(() => useDashboardMetrics());

    await waitFor(() => expect(result.current.data).toBeTruthy());

    expect(result.current.data?.tempoMedioColeta).toBe(12.5);
    expect(result.current.data?.taxaEntregaNoPrazo).toBe(88);
  });
});
