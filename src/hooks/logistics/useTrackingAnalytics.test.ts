import { describe, it, expect } from "vitest";
import {
  analyzeTrackingData,
  type TrackingPoint,
} from "./useTrackingAnalytics";

const ponto = (p: Partial<TrackingPoint>): TrackingPoint => ({
  id: p.id ?? "1",
  lalamove_order_id: "pedido-1",
  latitude: p.latitude ?? 0,
  longitude: p.longitude ?? 0,
  recorded_at: p.recorded_at ?? new Date().toISOString(),
  driver_name: p.driver_name ?? null,
  order_status: p.order_status ?? null,
});

describe("analyzeTrackingData", () => {
  it("ignora a linha sentinela (0,0) do pedido_criado no cálculo de distância/velocidade", () => {
    // Ficha 05-02: useLalamoveOrders.tsx grava a primeira linha com lat/lng 0
    // porque a coluna é NOT NULL e ainda não há GPS. Sem o filtro, essa linha
    // virava um "trecho" até o meio do Atlântico na primeira iteração do laço.
    const pontos: TrackingPoint[] = [
      ponto({
        id: "0",
        latitude: 0,
        longitude: 0,
        recorded_at: "2026-12-01T10:00:00Z",
        order_status: "pedido_criado:ASSIGNING_DRIVER",
      }),
      ponto({
        id: "1",
        latitude: -23.55,
        longitude: -46.63,
        recorded_at: "2026-12-01T10:05:00Z",
      }),
      ponto({
        id: "2",
        latitude: -23.551,
        longitude: -46.631,
        recorded_at: "2026-12-01T10:10:00Z",
      }),
    ];

    const metrics = analyzeTrackingData(pontos);

    expect(metrics).not.toBeNull();
    // Distância real entre os dois pontos de GPS é de poucos metros, não os
    // ~7.800km que o ponto (0,0) em São Paulo produziria.
    expect(metrics!.totalDistanceKm).toBeLessThan(1);
  });

  it("devolve null quando só existe a linha sentinela (0,0), sem GPS real", () => {
    const pontos: TrackingPoint[] = [
      ponto({ id: "0", latitude: 0, longitude: 0 }),
    ];

    expect(analyzeTrackingData(pontos)).toBeNull();
  });
});
