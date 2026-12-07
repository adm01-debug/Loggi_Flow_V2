import { waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHookWithQuery } from "@/test/renderWithQuery";

const mocks = vi.hoisted(() => ({
  resultado: { data: [] as unknown, error: null as unknown },
  from: vi.fn(),
  select: vi.fn(),
  is: vi.fn(),
  gte: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (...args: unknown[]) => {
      mocks.from(...args);
      return {
        select: (...a: unknown[]) => {
          mocks.select(...a);
          return {
            is: (...b: unknown[]) => {
              mocks.is(...b);
              return {
                gte: (...c: unknown[]) => {
                  mocks.gte(...c);
                  return Promise.resolve(mocks.resultado);
                },
              };
            },
          };
        },
      };
    },
  },
}));

import { useMapIntelligence } from "./useMapIntelligence";

const AGORA = new Date("2026-12-07T12:00:00.000Z");
const hAtras = (h: number) =>
  new Date(AGORA.getTime() - h * 3_600_000).toISOString();

interface Linha {
  numero_entrega: string;
  status: string;
  previsao_entrega: string | null;
  data_entrega_efetiva: string | null;
  created_at: string | null;
}

const linha = (parcial: Partial<Linha>): Linha => ({
  numero_entrega: "E-0",
  status: "pendente",
  previsao_entrega: null,
  data_entrega_efetiva: null,
  created_at: null,
  ...parcial,
});

describe("useMapIntelligence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(AGORA);
    mocks.resultado = { data: [], error: null };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("consulta entregas ativas dos ultimos 30 dias", async () => {
    const { result } = renderHookWithQuery(() => useMapIntelligence());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mocks.from).toHaveBeenCalledWith("entregas");
    expect(mocks.select).toHaveBeenCalledWith(
      "numero_entrega,status,previsao_entrega,data_entrega_efetiva,created_at",
    );
    expect(mocks.is).toHaveBeenCalledWith("deleted_at", null);
    expect(mocks.gte).toHaveBeenCalledWith(
      "created_at",
      new Date(AGORA.getTime() - 30 * 86_400_000).toISOString(),
    );
  });

  it("sem linhas: SLA nulo, contadores zerados e 10 pontos de tendencia", async () => {
    mocks.resultado = { data: null, error: null };
    const { result } = renderHookWithQuery(() => useMapIntelligence());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({
      slaPercent: null,
      finalizadasComPrazo: 0,
      emRota: 0,
      atrasadas: 0,
      ocorrencias: 0,
      rotaAtencao: null,
    });
    expect(result.current.data?.tendencia).toEqual(
      Array.from({ length: 10 }, () => ({ val: 0 })),
    );
    expect(result.current.data?.latenciaMs).toBeGreaterThanOrEqual(0);
  });

  it("calcula SLA so com finalizadas que tem previsao e data efetiva", async () => {
    mocks.resultado = {
      data: [
        linha({
          status: "entregue",
          previsao_entrega: hAtras(10),
          data_entrega_efetiva: hAtras(12),
        }),
        linha({
          status: "finalizado",
          previsao_entrega: hAtras(10),
          data_entrega_efetiva: hAtras(10),
        }),
        linha({
          status: "entregue",
          previsao_entrega: hAtras(10),
          data_entrega_efetiva: hAtras(2),
        }),
        // sem data efetiva ou sem previsao: fora da base
        linha({ status: "entregue", previsao_entrega: hAtras(10) }),
        linha({ status: "entregue", data_entrega_efetiva: hAtras(1) }),
      ],
      error: null,
    };
    const { result } = renderHookWithQuery(() => useMapIntelligence());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.finalizadasComPrazo).toBe(3);
    expect(result.current.data?.slaPercent).toBeCloseTo((2 / 3) * 100, 5);
  });

  it("conta em rota, atrasadas e escolhe a rota de maior atraso", async () => {
    mocks.resultado = {
      data: [
        linha({
          numero_entrega: "E-A",
          status: "em_transito",
          previsao_entrega: hAtras(5.5),
        }),
        linha({
          numero_entrega: "E-B",
          status: "despachado",
          previsao_entrega: hAtras(30),
        }),
        linha({
          numero_entrega: "E-C",
          status: "saiu_entrega",
          previsao_entrega: hAtras(8),
        }),
        // no prazo (previsao futura)
        linha({
          numero_entrega: "E-D",
          status: "em_transito",
          previsao_entrega: hAtras(-4),
        }),
        // sem previsao ou invalida: conta em rota, nunca atrasada
        linha({ numero_entrega: "E-E", status: "em_transito" }),
        linha({
          numero_entrega: "E-F",
          status: "em_transito",
          previsao_entrega: "data-invalida",
        }),
      ],
      error: null,
    };
    const { result } = renderHookWithQuery(() => useMapIntelligence());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.emRota).toBe(6);
    expect(result.current.data?.atrasadas).toBe(3);
    expect(result.current.data?.rotaAtencao).toEqual({
      numero: "E-B",
      atrasoHoras: 30,
    });
  });

  it("arredonda o atraso para baixo em horas cheias", async () => {
    mocks.resultado = {
      data: [
        linha({
          numero_entrega: "E-X",
          status: "em_transito",
          previsao_entrega: hAtras(2.9),
        }),
      ],
      error: null,
    };
    const { result } = renderHookWithQuery(() => useMapIntelligence());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.rotaAtencao).toEqual({
      numero: "E-X",
      atrasoHoras: 2,
    });
  });

  it("conta ocorrencias e ignora status fora de rota e finalizadas", async () => {
    mocks.resultado = {
      data: [
        linha({ status: "ocorrencia" }),
        linha({ status: "ocorrencia" }),
        linha({ status: "pendente", previsao_entrega: hAtras(50) }),
      ],
      error: null,
    };
    const { result } = renderHookWithQuery(() => useMapIntelligence());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({
      ocorrencias: 2,
      emRota: 0,
      atrasadas: 0,
      finalizadasComPrazo: 0,
      rotaAtencao: null,
    });
  });

  it("tendencia agrupa created_at por dia na janela de 10 dias", async () => {
    mocks.resultado = {
      data: [
        // dentro da ultima fatia (agora - 1h)
        linha({ created_at: hAtras(1) }),
        linha({ created_at: hAtras(3) }),
        // 9 dias atras: primeira fatia
        linha({ created_at: hAtras(9 * 24 + 12) }),
        // exatamente agora: indice clampado na ultima fatia
        linha({ created_at: AGORA.toISOString() }),
        // fora da janela de 10 dias, data invalida e created_at nulo
        linha({ created_at: hAtras(11 * 24) }),
        linha({ created_at: "nao-e-data" }),
        linha({ created_at: null }),
      ],
      error: null,
    };
    const { result } = renderHookWithQuery(() => useMapIntelligence());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const tendencia = result.current.data?.tendencia ?? [];
    expect(tendencia).toHaveLength(10);
    expect(tendencia[9]).toEqual({ val: 3 });
    expect(tendencia[0]).toEqual({ val: 1 });
    expect(tendencia.reduce((s, p) => s + p.val, 0)).toBe(4);
  });

  it("propaga o erro do supabase", async () => {
    mocks.resultado = { data: null, error: new Error("falha de rede") };
    const { result } = renderHookWithQuery(() => useMapIntelligence());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toBe("falha de rede");
  });
});
