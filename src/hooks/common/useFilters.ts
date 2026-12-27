import { useCallback, useMemo, useState } from "react";
import { DateRange } from "react-day-picker";
import { endOfDay, startOfDay } from "date-fns";

export interface FilterConfig<T> {
  search?: {
    fields: (keyof T)[];
    placeholder?: string;
  };
  dateRange?: {
    field: keyof T;
    label?: string;
  };
  status?: {
    field: keyof T;
    options: { value: string; label: string }[];
    label?: string;
  };
  select?: {
    [key: string]: {
      field: keyof T;
      options: { value: string; label: string }[];
      label?: string;
    };
  };
}

// Type for filter values - supports string, DateRange, or undefined
type FilterValue = string | DateRange | undefined;

export interface FilterState {
  search: string;
  dateRange: DateRange | undefined;
  status: string;
  // Dynamic keys for custom select filters
  [key: string]: FilterValue;
}

/**
 * Objeto unico para quem nao passa `inicial`: garante identidade estavel, para
 * o `useMemo` do estado efetivo nao recalcular a filtragem a cada render.
 */
const SEM_INICIAL: Partial<FilterState> = {};

/**
 * O periodo vale por dias inteiros: o calendario entrega `to` a meia-noite e o
 * atalho "Hoje" entrega `from` = `to` = agora, entao comparar o instante cortaria
 * o proprio dia escolhido.
 */
export function limitesDoPeriodo(periodo: DateRange | undefined) {
  return {
    inicio: periodo?.from ? startOfDay(periodo.from) : undefined,
    fim: periodo?.from && periodo.to ? endOfDay(periodo.to) : undefined,
  };
}

// Using a generic constraint that allows any object type
export function useFilters<T extends object>(
  data: T[],
  config: FilterConfig<T>,
  /** Etapa 171: estado inicial vindo da URL, para o link colado abrir filtrado. */
  inicial: Partial<FilterState> = SEM_INICIAL,
) {
  const [filters, setFilters] = useState<FilterState>(() => ({
    search: "",
    dateRange: undefined,
    status: "all",
    ...inicial,
  }));

  // Etapa 186: os valores que vem por `inicial` (URL) mandam tambem *depois*
  // do primeiro render — sem isto o Voltar do navegador mudava o endereco e a
  // lista continuava filtrada. Quem nao passa `inicial` recebe o mesmo objeto
  // de estado, e a filtragem segue memoizada como antes.
  const filtersEfetivos = useMemo<FilterState>(() => {
    const comExterno = { ...filters };
    for (const [chave, valor] of Object.entries(inicial)) {
      if (valor !== undefined) comExterno[chave] = valor;
    }
    return comExterno;
  }, [filters, inicial]);

  const setSearch = useCallback((value: string) => {
    setFilters((prev) => ({ ...prev, search: value }));
  }, []);

  const setDateRange = useCallback((value: DateRange | undefined) => {
    setFilters((prev) => ({ ...prev, dateRange: value }));
  }, []);

  const setStatus = useCallback((value: string) => {
    setFilters((prev) => ({ ...prev, status: value }));
  }, []);

  const setFilter = useCallback((key: string, value: FilterValue) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({
      search: "",
      dateRange: undefined,
      status: "all",
    });
  }, []);

  const filteredData = useMemo((): T[] => {
    let result = [...data];

    // Filtro de busca
    if (filtersEfetivos.search && config.search) {
      const searchLower = String(filtersEfetivos.search).toLowerCase();
      result = result.filter((item) =>
        config.search!.fields.some((field) => {
          const value = (item as Record<string, unknown>)[field as string];
          return value && String(value).toLowerCase().includes(searchLower);
        }),
      );
    }

    // Filtro de data
    const { inicio, fim } = limitesDoPeriodo(filtersEfetivos.dateRange);
    if (inicio && config.dateRange) {
      result = result.filter((item) => {
        const itemDate = new Date(
          (item as Record<string, unknown>)[
            config.dateRange!.field as string
          ] as string,
        );
        if (fim) {
          return itemDate >= inicio && itemDate <= fim;
        }
        return itemDate >= inicio;
      });
    }

    // Filtro de status
    if (
      filtersEfetivos.status &&
      filtersEfetivos.status !== "all" &&
      config.status
    ) {
      result = result.filter(
        (item) =>
          (item as Record<string, unknown>)[config.status!.field as string] ===
          filtersEfetivos.status,
      );
    }

    // Filtros customizados
    if (config.select) {
      Object.entries(config.select).forEach(([key, selectConfig]) => {
        const filterValue = filtersEfetivos[key];
        if (filterValue && filterValue !== "all") {
          result = result.filter(
            (item) =>
              (item as Record<string, unknown>)[
                selectConfig.field as string
              ] === filterValue,
          );
        }
      });
    }

    return result;
  }, [data, filtersEfetivos, config]);

  const hasActiveFilters = useMemo(() => {
    return (
      filtersEfetivos.search !== "" ||
      filtersEfetivos.dateRange !== undefined ||
      filtersEfetivos.status !== "all" ||
      Object.keys(filtersEfetivos).some(
        (key) =>
          !["search", "dateRange", "status"].includes(key) &&
          filtersEfetivos[key] !== "all" &&
          filtersEfetivos[key] !== undefined,
      )
    );
  }, [filtersEfetivos]);

  return {
    filters: filtersEfetivos,
    filteredData,
    setSearch,
    setDateRange,
    setStatus,
    setFilter,
    clearFilters,
    hasActiveFilters,
    totalFiltered: filteredData.length,
    totalOriginal: data.length,
  };
}

export default useFilters;
