import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useFilters, type FilterConfig } from "./useFilters";

interface Linha {
  numero: string;
  cliente: string;
  status: string;
  transportadora: string;
  criado_em: string;
}

const dados: Linha[] = [
  {
    numero: "ENT-1",
    cliente: "ACME",
    status: "entregue",
    transportadora: "T1",
    criado_em: "2026-01-10",
  },
  {
    numero: "ENT-2",
    cliente: "Beta Ltda",
    status: "em_transito",
    transportadora: "T2",
    criado_em: "2026-02-10",
  },
  {
    numero: "ENT-3",
    cliente: "acme filial",
    status: "entregue",
    transportadora: "T2",
    criado_em: "2026-03-10",
  },
];

const config: FilterConfig<Linha> = {
  search: { fields: ["numero", "cliente"] },
  dateRange: { field: "criado_em" },
  status: { field: "status", options: [] },
  select: { transportadora: { field: "transportadora", options: [] } },
};

describe("useFilters", () => {
  it("sem filtro devolve tudo e hasActiveFilters é false", () => {
    const { result } = renderHook(() => useFilters(dados, config));
    expect(result.current.filteredData).toHaveLength(3);
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("busca ignora maiúscula e varre os campos configurados", () => {
    const { result } = renderHook(() => useFilters(dados, config));
    act(() => result.current.setSearch("ACME"));
    expect(result.current.filteredData.map((d) => d.numero)).toEqual([
      "ENT-1",
      "ENT-3",
    ]);
    act(() => result.current.setSearch("ent-2"));
    expect(result.current.filteredData.map((d) => d.numero)).toEqual(["ENT-2"]);
  });

  it("busca sem resultado devolve lista vazia, não a lista inteira", () => {
    const { result } = renderHook(() => useFilters(dados, config));
    act(() => result.current.setSearch("nao-existe"));
    expect(result.current.filteredData).toEqual([]);
  });

  it("status 'all' não filtra; status específico filtra", () => {
    const { result } = renderHook(() => useFilters(dados, config));
    act(() => result.current.setStatus("entregue"));
    expect(result.current.filteredData).toHaveLength(2);
    act(() => result.current.setStatus("all"));
    expect(result.current.filteredData).toHaveLength(3);
  });

  it("intervalo de datas corta por from e por to", () => {
    const { result } = renderHook(() => useFilters(dados, config));
    act(() =>
      result.current.setDateRange({
        from: new Date("2026-02-01"),
        to: new Date("2026-02-28"),
      }),
    );
    expect(result.current.filteredData.map((d) => d.numero)).toEqual(["ENT-2"]);
  });

  it("só `from` mantém tudo a partir da data", () => {
    const { result } = renderHook(() => useFilters(dados, config));
    act(() =>
      result.current.setDateRange({
        from: new Date("2026-02-01"),
        to: undefined,
      }),
    );
    expect(result.current.filteredData.map((d) => d.numero)).toEqual([
      "ENT-2",
      "ENT-3",
    ]);
  });

  it("filtro customizado (select) soma com os outros", () => {
    const { result } = renderHook(() => useFilters(dados, config));
    act(() => result.current.setFilter("transportadora", "T2"));
    expect(result.current.filteredData).toHaveLength(2);
    act(() => result.current.setStatus("entregue"));
    expect(result.current.filteredData.map((d) => d.numero)).toEqual(["ENT-3"]);
  });

  it("clearFilters zera tudo", () => {
    const { result } = renderHook(() => useFilters(dados, config));
    act(() => result.current.setSearch("acme"));
    act(() => result.current.setStatus("entregue"));
    act(() => result.current.setFilter("transportadora", "T2"));
    expect(result.current.hasActiveFilters).toBe(true);
    act(() => result.current.clearFilters());
    expect(result.current.filteredData).toHaveLength(3);
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("não muta a lista de entrada", () => {
    const copia = JSON.parse(JSON.stringify(dados));
    const { result } = renderHook(() => useFilters(dados, config));
    act(() => result.current.setStatus("entregue"));
    expect(dados).toEqual(copia);
  });
});
