import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  calculateQuotations: vi.fn(),
  analyzeCarriers: vi.fn(),
  freight: { current: null as unknown },
  carrier: { current: null as unknown },
  toastSuccess: vi.fn(),
}));

vi.mock("@/hooks/logistics/useFreightQuotation", () => ({
  useFreightQuotation: () => mocks.freight.current,
}));

vi.mock("@/hooks/logistics/useSmartCarrierSelection", () => ({
  useSmartCarrierSelection: () => mocks.carrier.current,
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

import { useQuotationFlow } from "@/hooks/logistics/useQuotationFlow";
import type { CargoData } from "@/hooks/logistics/useQuotationFlow";
import type { QuotationResult } from "@/hooks/logistics/useFreightQuotation";

const carga: CargoData = {
  estado_destino: "SP",
  peso_kg: 12,
  volumes: 2,
  valor_mercadoria: 900,
};

function resultado(id: string, regiao: string, valor: number): QuotationResult {
  return {
    transportadora_id: id,
    regiao_destino: regiao,
    valor_total: valor,
  } as unknown as QuotationResult;
}

function precoAnormal(r: QuotationResult): boolean | undefined {
  return (r as unknown as { preco_anormal?: boolean }).preco_anormal;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
  mocks.calculateQuotations.mockReset();
  mocks.freight.current = {
    tabelasFrete: [],
    transportadoras: [],
    isLoadingTabelas: false,
    isErrorTabelas: false,
    calculateQuotations: mocks.calculateQuotations,
    addTabelaFrete: vi.fn(),
    updateTabelaFrete: vi.fn(),
    deleteTabelaFrete: vi.fn(),
  };
  mocks.carrier.current = { analyzeCarriers: mocks.analyzeCarriers };
});

describe("useQuotationFlow estado inicial e dados derivados", () => {
  it("comeca no passo dados, sem busca e sem selecao", () => {
    const { result } = renderHook(() => useQuotationFlow());
    expect(result.current.step).toBe("dados");
    expect(result.current.cargoData).toBeNull();
    expect(result.current.hasSearched).toBe(false);
    expect(result.current.selectedResult).toBeNull();
    expect(result.current.quotationResults).toEqual([]);
    expect(result.current.stats).toEqual({
      tabelas: 0,
      transportadoras: 0,
      estados: 0,
    });
  });

  it("normaliza tabelas de frete aplicando defaults e calcula as estatisticas", () => {
    mocks.freight.current = {
      ...(mocks.freight.current as object),
      tabelasFrete: [
        {
          id: "t1",
          transportadora_id: "tr1",
          transportadora: { nome_fantasia: "Rapido" },
          estado_destino: "SP",
          peso_min_kg: 2,
          peso_max_kg: 50,
          preco_por_kg: 3.5,
          prazo_dias: 2,
        },
        { id: "t2", transportadora_id: "tr2", estado_destino: "SP" },
        { id: "t3", transportadora_id: "tr2", estado_destino: "RJ" },
      ],
      transportadoras: [{ id: "tr1" }, { id: "tr2" }],
      isLoadingTabelas: true,
      isErrorTabelas: true,
    };
    const { result } = renderHook(() => useQuotationFlow());

    expect(result.current.tabelasList[0]).toEqual({
      id: "t1",
      transportadora_id: "tr1",
      transportadora_nome: "Rapido",
      estado_destino: "SP",
      peso_min: 2,
      peso_max: 50,
      valor_kg: 3.5,
      prazo_dias: 2,
      taxa_fixa: 0,
    });
    expect(result.current.tabelasList[1]).toMatchObject({
      transportadora_nome: "N/A",
      peso_min: 0,
      peso_max: 100,
      valor_kg: 0,
      prazo_dias: 5,
      taxa_fixa: 0,
    });
    expect(result.current.stats).toEqual({
      tabelas: 3,
      transportadoras: 2,
      estados: 2,
    });
    expect(result.current.isLoadingTabelas).toBe(true);
    expect(result.current.isErrorTabelas).toBe(true);
  });

  it("tolera useFreightQuotation e smartCarrier indefinidos", async () => {
    mocks.freight.current = undefined;
    mocks.carrier.current = undefined;
    const { result } = renderHook(() => useQuotationFlow());

    expect(result.current.tabelasList).toEqual([]);
    expect(result.current.isLoadingTabelas).toBe(false);
    expect(result.current.isErrorTabelas).toBe(false);
    expect(result.current.addTabelaFrete).toBeUndefined();

    await act(async () => {
      await result.current.calculate(carga);
    });
    // Sem calculateQuotations o fluxo nao avanca de passo
    expect(result.current.cargoData).toEqual(carga);
    expect(result.current.step).toBe("dados");
    expect(result.current.hasSearched).toBe(false);

    let cenarios: unknown;
    await act(async () => {
      cenarios = await result.current.simulateScenario(carga, 3);
    });
    expect(cenarios).toEqual([]);
  });
});

describe("useQuotationFlow.calculate", () => {
  it("chama o calculo, a analise de transportadoras e avanca para resultados", async () => {
    mocks.calculateQuotations.mockResolvedValueOnce([
      resultado("a", "SP", 100),
      resultado("b", "SP", 120),
    ]);
    const { result } = renderHook(() => useQuotationFlow());

    await act(async () => {
      await result.current.calculate({ ...carga, event_type: "coleta" });
    });

    expect(mocks.calculateQuotations).toHaveBeenCalledWith({
      estado_destino: "SP",
      peso_kg: 12,
      event_type: "coleta",
    });
    expect(mocks.analyzeCarriers).toHaveBeenCalledWith({
      estado_destino: "SP",
      peso_kg: 12,
      urgencia: "normal",
    });
    expect(result.current.step).toBe("resultados");
    expect(result.current.hasSearched).toBe(true);
    expect(result.current.quotationResults).toHaveLength(2);
    expect(result.current.history).toHaveLength(1);
    expect(result.current.history[0].data).toMatchObject({
      estado_destino: "SP",
    });
    expect(window.localStorage.getItem("freight-history:u1")).toContain("SP");
  });

  it("nao marca preco anormal com menos de 3 resultados", async () => {
    mocks.calculateQuotations.mockResolvedValueOnce([
      resultado("a", "SP", 10),
      resultado("b", "SP", 1000),
    ]);
    const { result } = renderHook(() => useQuotationFlow());
    await act(async () => {
      await result.current.calculate(carga);
    });
    expect(result.current.quotationResults.map(precoAnormal)).toEqual([
      undefined,
      undefined,
    ]);
  });

  it("marca como anormal o preco que foge mais de 1,5 desvio da media", async () => {
    mocks.calculateQuotations.mockResolvedValueOnce([
      resultado("a", "SP", 100),
      resultado("b", "SP", 100),
      resultado("c", "SP", 100),
      resultado("d", "SP", 100),
      resultado("e", "SP", 1000),
    ]);
    const { result } = renderHook(() => useQuotationFlow());
    await act(async () => {
      await result.current.calculate(carga);
    });
    expect(result.current.quotationResults.map(precoAnormal)).toEqual([
      false,
      false,
      false,
      false,
      true,
    ]);
  });

  it("calculateQuotations retornando undefined vira lista vazia sem historico", async () => {
    mocks.calculateQuotations.mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useQuotationFlow());
    await act(async () => {
      await result.current.calculate(carga);
    });
    expect(result.current.quotationResults).toEqual([]);
    expect(result.current.hasSearched).toBe(true);
    expect(result.current.history).toEqual([]);
  });

  it("mantem apenas as 20 cotacoes mais recentes no historico", async () => {
    const antigos = Array.from({ length: 20 }, (_, i) => ({
      data: { ...carga, estado_destino: `X${i}` },
      results: [],
      date: "2026-01-01T00:00:00.000Z",
    }));
    window.localStorage.setItem("freight-history:u1", JSON.stringify(antigos));
    mocks.calculateQuotations.mockResolvedValueOnce([resultado("a", "SP", 1)]);
    const { result } = renderHook(() => useQuotationFlow());

    await act(async () => {
      await result.current.calculate(carga);
    });

    expect(result.current.history).toHaveLength(20);
    expect(result.current.history[0].data.estado_destino).toBe("SP");
    expect(result.current.history[19].data.estado_destino).toBe("X18");
  });

  it("registra erro no console quando o calculo falha e ainda mostra resultados vazios", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.calculateQuotations.mockRejectedValueOnce(new Error("boom"));
    const { result } = renderHook(() => useQuotationFlow());
    await act(async () => {
      await result.current.calculate(carga);
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(result.current.step).toBe("resultados");
    spy.mockRestore();
  });
});

describe("useQuotationFlow.simulateScenario", () => {
  it("divide o peso por volumes e calcula um cenario para cada quantidade", async () => {
    mocks.calculateQuotations
      .mockResolvedValueOnce([resultado("a", "SP", 10)])
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce([]);
    const { result } = renderHook(() => useQuotationFlow());

    let cenarios: Array<{ volumes: number; results: unknown[] }> = [];
    await act(async () => {
      cenarios = await result.current.simulateScenario(
        { ...carga, peso_kg: 30 },
        3,
      );
    });

    expect(mocks.calculateQuotations.mock.calls.map((c) => c[0])).toEqual([
      { estado_destino: "SP", peso_kg: 10 },
      { estado_destino: "SP", peso_kg: 20 },
      { estado_destino: "SP", peso_kg: 30 },
    ]);
    expect(cenarios.map((c) => c.volumes)).toEqual([1, 2, 3]);
    expect(cenarios[0].results).toHaveLength(1);
    expect(cenarios[1].results).toEqual([]);
  });
});

describe("useQuotationFlow templates", () => {
  it("salva, carrega e exclui templates de carga", () => {
    const { result } = renderHook(() => useQuotationFlow());

    act(() => {
      result.current.saveTemplate("Caixa padrao", carga);
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Template salvo!");
    expect(result.current.templates).toHaveLength(1);
    const salvo = result.current.templates[0];
    expect(salvo).toMatchObject({ nome: "Caixa padrao", data: carga });
    expect(typeof salvo.id).toBe("string");
    expect(salvo.id.length).toBeGreaterThan(0);
    expect(window.localStorage.getItem("freight-cargo-templates:u1")).toContain(
      "Caixa padrao",
    );

    act(() => {
      result.current.loadTemplate(salvo);
    });
    expect(result.current.cargoData).toEqual(carga);
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      'Template "Caixa padrao" carregado',
    );

    act(() => {
      result.current.deleteTemplate(salvo.id);
    });
    expect(result.current.templates).toEqual([]);
  });

  it("excluir template inexistente nao remove os demais", () => {
    const { result } = renderHook(() => useQuotationFlow());
    act(() => {
      result.current.saveTemplate("A", carga);
    });
    act(() => {
      result.current.deleteTemplate("nao-existe");
    });
    expect(result.current.templates).toHaveLength(1);
  });
});

describe("useQuotationFlow favoritos e navegacao", () => {
  it("alterna favorito por transportadora e regiao", () => {
    const { result } = renderHook(() => useQuotationFlow());
    const r = resultado("a", "SP", 10);

    expect(result.current.isFavorite(r)).toBe(false);
    act(() => result.current.toggleFavorite(r));
    expect(result.current.isFavorite(r)).toBe(true);
    expect(result.current.favorites).toHaveLength(1);

    // mesma transportadora em outra regiao nao conta como favorito
    expect(result.current.isFavorite(resultado("a", "RJ", 10))).toBe(false);

    act(() => result.current.toggleFavorite(resultado("a", "RJ", 11)));
    expect(result.current.favorites).toHaveLength(2);

    act(() => result.current.toggleFavorite(resultado("a", "SP", 99)));
    expect(result.current.favorites).toHaveLength(1);
    expect(result.current.isFavorite(r)).toBe(false);
  });

  it("selectAndAdvance guarda a opcao e vai para despachar; resetFlow limpa tudo", async () => {
    mocks.calculateQuotations.mockResolvedValueOnce([resultado("a", "SP", 5)]);
    const { result } = renderHook(() => useQuotationFlow());
    await act(async () => {
      await result.current.calculate(carga);
    });
    const escolhido = result.current.quotationResults[0];

    act(() => result.current.selectAndAdvance(escolhido));
    expect(result.current.selectedResult).toEqual(escolhido);
    expect(result.current.step).toBe("despachar");

    act(() => result.current.setStep("comparar"));
    expect(result.current.step).toBe("comparar");

    act(() => result.current.resetFlow());
    expect(result.current.step).toBe("dados");
    expect(result.current.cargoData).toBeNull();
    expect(result.current.quotationResults).toEqual([]);
    expect(result.current.selectedResult).toBeNull();
    expect(result.current.hasSearched).toBe(false);
  });
});
