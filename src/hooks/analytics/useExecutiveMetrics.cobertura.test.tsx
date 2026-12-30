import { waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHookWithQuery } from "@/test/renderWithQuery";

type Linhas = Record<string, unknown>[] | null;

const mocks = vi.hoisted(() => ({
  user: { id: "u1" } as { id: string } | null,
  porTabela: {} as Record<string, Linhas>,
  chamadas: [] as { tabela: string; metodo: string; args: unknown[] }[],
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: mocks.user }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const metodos = ["select", "is", "gte", "lte", "limit", "eq", "in", "not"];
  return {
    supabase: {
      from: (tabela: string) => {
        let selecionado = "";
        const chain: Record<string, unknown> = {};
        for (const metodo of metodos) {
          chain[metodo] = (...args: unknown[]) => {
            if (metodo === "select") selecionado = String(args[0]);
            mocks.chamadas.push({ tabela, metodo, args });
            return chain;
          };
        }
        chain.then = (
          ok: (v: unknown) => unknown,
          ko?: (e: unknown) => unknown,
        ) => {
          // entregas e coletas sao lidas por duas consultas diferentes: a chave separa pelo select
          let chave = tabela;
          if (selecionado.includes("transportadora_id")) chave = "carrier";
          else if (selecionado.includes("data_efetiva_coleta")) chave = "media";
          const data = chave in mocks.porTabela ? mocks.porTabela[chave] : [];
          return Promise.resolve({ data, error: null }).then(ok, ko);
        };
        return chain;
      },
    },
  };
});

import { useExecutiveMetrics } from "./useExecutiveMetrics";

const dia = (ano: number, mes: number, d: number, h = 12) =>
  new Date(ano, mes, d, h).toISOString();

describe("useExecutiveMetrics", () => {
  beforeEach(() => {
    mocks.user = { id: "u1" };
    mocks.porTabela = {};
    mocks.chamadas.length = 0;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 15, 12));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sem usuario nenhuma das tres consultas dispara", () => {
    mocks.user = null;
    const { result } = renderHookWithQuery(() => useExecutiveMetrics());
    expect(result.current.trends.fetchStatus).toBe("idle");
    expect(result.current.carrierOtif.fetchStatus).toBe("idle");
    expect(result.current.avgCollectionTime.fetchStatus).toBe("idle");
    expect(mocks.chamadas).toHaveLength(0);
  });

  describe("trends", () => {
    it("devolve seis meses em ordem cronologica, mesmo sem dados", async () => {
      const { result } = renderHookWithQuery(() => useExecutiveMetrics());
      await waitFor(() => expect(result.current.trends.isSuccess).toBe(true));

      const meses = result.current.trends.data!;
      expect(meses.map((m) => m.month)).toEqual([
        "Jul/26",
        "Aug/26",
        "Sep/26",
        "Oct/26",
        "Nov/26",
        "Dec/26",
      ]);
      expect(meses.every((m) => m.entregas === 0 && m.otif === 0)).toBe(true);
    });

    it("consulta a janela dos seis meses uma vez por tabela", async () => {
      const { result } = renderHookWithQuery(() => useExecutiveMetrics());
      await waitFor(() => expect(result.current.trends.isSuccess).toBe(true));

      const gte = mocks.chamadas.filter(
        (c) => c.metodo === "gte" && c.tabela === "entregas",
      );
      expect(gte).toHaveLength(1);
      expect(gte[0].args).toEqual([
        "created_at",
        new Date(2026, 6, 1).toISOString(),
      ]);
      for (const tabela of ["entregas", "coletas", "ocorrencias"]) {
        expect(
          mocks.chamadas.filter(
            (c) => c.tabela === tabela && c.metodo === "gte",
          ),
        ).toHaveLength(1);
      }
      // coletas/entregas ignoram removidas; ocorrencias nao tem deleted_at
      expect(
        mocks.chamadas.filter((c) => c.metodo === "is").map((c) => c.tabela),
      ).toEqual(expect.arrayContaining(["entregas", "coletas"]));
      expect(
        mocks.chamadas.some(
          (c) => c.tabela === "ocorrencias" && c.metodo === "is",
        ),
      ).toBe(false);
    });

    it("agrupa por mes e calcula entregas, coletas, ocorrencias, frete e OTIF", async () => {
      mocks.porTabela = {
        entregas: [
          {
            status: "entregue",
            valor_frete: 100,
            previsao_entrega: dia(2026, 10, 12),
            data_entrega_efetiva: dia(2026, 10, 11),
            created_at: dia(2026, 10, 5),
          },
          {
            status: "finalizado",
            valor_frete: 50.5,
            previsao_entrega: dia(2026, 10, 12),
            data_entrega_efetiva: dia(2026, 10, 20),
            created_at: dia(2026, 10, 6),
          },
          {
            status: "entregue",
            valor_frete: null,
            previsao_entrega: null,
            data_entrega_efetiva: dia(2026, 10, 20),
            created_at: dia(2026, 10, 7),
          },
          {
            status: "em_transito",
            valor_frete: 10,
            previsao_entrega: null,
            data_entrega_efetiva: null,
            created_at: dia(2026, 10, 8),
          },
          {
            status: "entregue",
            valor_frete: 30,
            previsao_entrega: dia(2026, 11, 12),
            data_entrega_efetiva: dia(2026, 11, 10),
            created_at: dia(2026, 11, 2),
          },
        ],
        coletas: [
          { id: "c1", created_at: dia(2026, 10, 3) },
          { id: "c2", created_at: dia(2026, 11, 3) },
          { id: "c3", created_at: dia(2026, 11, 4) },
        ],
        ocorrencias: [{ id: "o1", created_at: dia(2026, 10, 9) }],
      };
      const { result } = renderHookWithQuery(() => useExecutiveMetrics());
      await waitFor(() => expect(result.current.trends.isSuccess).toBe(true));

      const [nov, dez] = result.current.trends.data!.slice(-2);
      expect(nov).toEqual({
        month: "Nov/26",
        entregas: 4,
        coletas: 1,
        ocorrencias: 1,
        custoFrete: 160.5,
        // 3 entregues, 1 no prazo -> 33,3%
        otif: 33.3,
      });
      expect(dez).toEqual({
        month: "Dec/26",
        entregas: 1,
        coletas: 2,
        ocorrencias: 0,
        custoFrete: 30,
        otif: 100,
      });
    });

    it("tolera linhas nulas vindas do banco", async () => {
      mocks.porTabela = {
        entregas: null,
        coletas: null,
        ocorrencias: null,
      };
      const { result } = renderHookWithQuery(() => useExecutiveMetrics());
      await waitFor(() => expect(result.current.trends.isSuccess).toBe(true));
      expect(result.current.trends.data).toHaveLength(6);
    });
  });

  describe("carrierOtif", () => {
    it("filtra homologadas ativas e entregas em andamento ou finalizadas", async () => {
      const { result } = renderHookWithQuery(() => useExecutiveMetrics());
      await waitFor(() =>
        expect(result.current.carrierOtif.isSuccess).toBe(true),
      );

      expect(mocks.chamadas).toContainEqual({
        tabela: "transportadoras_publicas",
        metodo: "eq",
        args: ["homologada", true],
      });
      expect(mocks.chamadas).toContainEqual({
        tabela: "entregas",
        metodo: "in",
        args: [
          "status",
          [
            "entregue",
            "finalizado",
            "despachado",
            "em_transito",
            "saiu_entrega",
          ],
        ],
      });
    });

    it("calcula OTIF e custo medio, ordena por OTIF e descarta sem entregas", async () => {
      mocks.porTabela = {
        transportadoras_publicas: [
          { id: "t1", nome_fantasia: "Rapida" },
          { id: "t2", nome_fantasia: null },
          { id: "t3", nome_fantasia: "Parada" },
        ],
        carrier: [
          {
            transportadora_id: "t1",
            status: "entregue",
            valor_frete: 100,
            previsao_entrega: "2026-12-10T10:00:00Z",
            data_entrega_efetiva: "2026-12-12T10:00:00Z",
          },
          {
            transportadora_id: "t1",
            status: "finalizado",
            valor_frete: 50,
            previsao_entrega: "2026-12-10T10:00:00Z",
            data_entrega_efetiva: "2026-12-09T10:00:00Z",
          },
          {
            transportadora_id: "t1",
            status: "em_transito",
            valor_frete: null,
            previsao_entrega: null,
            data_entrega_efetiva: null,
          },
          {
            transportadora_id: "t2",
            status: "entregue",
            valor_frete: 80,
            previsao_entrega: "2026-12-10T10:00:00Z",
            data_entrega_efetiva: "2026-12-10T10:00:00Z",
          },
          {
            transportadora_id: "t2",
            status: "entregue",
            valor_frete: 20,
            previsao_entrega: "2026-12-10T10:00:00Z",
            data_entrega_efetiva: "2026-12-10T09:00:00Z",
          },
          {
            transportadora_id: "outra",
            status: "entregue",
            valor_frete: 999,
            previsao_entrega: null,
            data_entrega_efetiva: null,
          },
        ],
      };
      const { result } = renderHookWithQuery(() => useExecutiveMetrics());
      await waitFor(() =>
        expect(result.current.carrierOtif.isSuccess).toBe(true),
      );

      expect(result.current.carrierOtif.data).toEqual([
        {
          id: "t2",
          name: "Sem nome",
          total: 2,
          onTime: 2,
          otifRate: 100,
          avgCost: 50,
        },
        {
          id: "t1",
          name: "Rapida",
          total: 3,
          onTime: 1,
          otifRate: 50,
          avgCost: 50,
        },
      ]);
    });

    it("transportadora so com entregas em rota tem OTIF zero", async () => {
      mocks.porTabela = {
        transportadoras_publicas: [{ id: "t1", nome_fantasia: "Rapida" }],
        carrier: [
          {
            transportadora_id: "t1",
            status: "despachado",
            valor_frete: 40,
            previsao_entrega: null,
            data_entrega_efetiva: null,
          },
        ],
      };
      const { result } = renderHookWithQuery(() => useExecutiveMetrics());
      await waitFor(() =>
        expect(result.current.carrierOtif.isSuccess).toBe(true),
      );
      expect(result.current.carrierOtif.data).toEqual([
        {
          id: "t1",
          name: "Rapida",
          total: 1,
          onTime: 0,
          otifRate: 0,
          avgCost: 40,
        },
      ]);
    });

    it("sem dados devolve lista vazia", async () => {
      mocks.porTabela = { transportadoras_publicas: null, carrier: null };
      const { result } = renderHookWithQuery(() => useExecutiveMetrics());
      await waitFor(() =>
        expect(result.current.carrierOtif.isSuccess).toBe(true),
      );
      expect(result.current.carrierOtif.data).toEqual([]);
    });
  });

  describe("avgCollectionTime", () => {
    it("consulta coletas ativas com data efetiva preenchida", async () => {
      const { result } = renderHookWithQuery(() => useExecutiveMetrics());
      await waitFor(() =>
        expect(result.current.avgCollectionTime.isSuccess).toBe(true),
      );
      expect(mocks.chamadas).toContainEqual({
        tabela: "coletas",
        metodo: "not",
        args: ["data_efetiva_coleta", "is", null],
      });
      expect(mocks.chamadas).toContainEqual({
        tabela: "coletas",
        metodo: "select",
        args: ["created_at, data_efetiva_coleta"],
      });
    });

    it("sem coletas devolve zero", async () => {
      mocks.porTabela = { media: [] };
      const { result } = renderHookWithQuery(() => useExecutiveMetrics());
      await waitFor(() =>
        expect(result.current.avgCollectionTime.isSuccess).toBe(true),
      );
      expect(result.current.avgCollectionTime.data).toBe(0);
    });

    it("media de horas com uma casa e horas negativas contadas como zero", async () => {
      mocks.porTabela = {
        media: [
          {
            created_at: "2026-12-01T00:00:00Z",
            data_efetiva_coleta: "2026-12-01T10:00:00Z",
          },
          {
            created_at: "2026-12-01T00:00:00Z",
            data_efetiva_coleta: "2026-12-02T01:00:00Z",
          },
          {
            created_at: "2026-12-05T00:00:00Z",
            data_efetiva_coleta: "2026-12-04T00:00:00Z",
          },
        ],
      };
      const { result } = renderHookWithQuery(() => useExecutiveMetrics());
      await waitFor(() =>
        expect(result.current.avgCollectionTime.isSuccess).toBe(true),
      );
      // (10 + 25 + 0) / 3 = 11,666... -> 11,7
      expect(result.current.avgCollectionTime.data).toBe(11.7);
    });
  });
});
