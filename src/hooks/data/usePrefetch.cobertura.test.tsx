import { beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { renderHookWithQuery } from "@/test/renderWithQuery";

const h = vi.hoisted(() => ({
  calls: [] as { table: string; op: string; args: unknown[] }[],
  data: [{ id: "x" }] as unknown[],
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const op of ["select", "is", "order", "limit"]) {
        chain[op] = (...args: unknown[]) => {
          h.calls.push({ table, op, args });
          return chain;
        };
      }
      chain.then = (resolve: (v: unknown) => unknown) =>
        Promise.resolve({ data: h.data }).then(resolve);
      return chain;
    },
  },
}));

import { usePrefetch } from "./usePrefetch";

// Cada rota deve disparar a consulta da tabela e a chave de cache certas.
const ROTAS: {
  rota: string;
  chave: string;
  tabela: string;
  limite: number;
  stale: number;
}[] = [
  {
    rota: "/",
    chave: "dashboard-metrics",
    tabela: "entregas",
    limite: 1,
    stale: QUERY_STALE_TIME.DASHBOARD,
  },
  {
    rota: "/envios",
    chave: "entregas",
    tabela: "entregas",
    limite: 50,
    stale: QUERY_STALE_TIME.DYNAMIC,
  },
  {
    rota: "/coletas",
    chave: "coletas",
    tabela: "coletas",
    limite: 50,
    stale: QUERY_STALE_TIME.DYNAMIC,
  },
  {
    rota: "/transportadoras",
    chave: "transportadoras",
    tabela: "transportadoras_publicas",
    limite: 200,
    stale: QUERY_STALE_TIME.STATIC,
  },
  {
    rota: "/clientes",
    chave: "clientes",
    tabela: "clientes",
    limite: 500,
    stale: QUERY_STALE_TIME.STATIC,
  },
  {
    rota: "/analytics",
    chave: "analytics-summary",
    tabela: "entregas",
    limite: 200,
    stale: QUERY_STALE_TIME.DASHBOARD,
  },
];

let client: QueryClient;

beforeEach(() => {
  h.calls = [];
  h.data = [{ id: "x" }];
  // gcTime padrão: sem observadores, gcTime 0 descartaria o dado prefetchado.
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe("usePrefetch", () => {
  it.each(ROTAS)(
    "prefetch de $rota consulta $tabela (limit $limite) e guarda em [$chave]",
    async ({ rota, chave, tabela, limite }) => {
      const { result } = renderHookWithQuery(() => usePrefetch(), client);

      result.current.prefetch(rota);

      await waitFor(() =>
        expect(client.getQueryData([chave])).toEqual([{ id: "x" }]),
      );
      const daTabela = h.calls.filter((c) => c.table === tabela);
      expect(daTabela.find((c) => c.op === "is")?.args).toEqual([
        "deleted_at",
        null,
      ]);
      expect(daTabela.find((c) => c.op === "limit")?.args).toEqual([limite]);
    },
  );

  it.each(ROTAS)(
    "prefetch de $rota aplica staleTime $stale",
    async ({ rota, chave, stale }) => {
      const { result } = renderHookWithQuery(() => usePrefetch(), client);
      const spy = vi.spyOn(client, "prefetchQuery");

      result.current.prefetch(rota);

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0]).toMatchObject({
        queryKey: [chave],
        staleTime: stale,
      });
      await waitFor(() => expect(client.getQueryData([chave])).toBeDefined());
    },
  );

  it("ordena /envios e /coletas por created_at desc e /clientes por razao_social", async () => {
    const { result } = renderHookWithQuery(() => usePrefetch(), client);
    result.current.prefetch("/envios");
    result.current.prefetch("/clientes");
    result.current.prefetch("/transportadoras");
    await waitFor(() =>
      expect(client.getQueryData(["transportadoras"])).toBeDefined(),
    );

    const orders = h.calls.filter((c) => c.op === "order");
    expect(orders).toContainEqual({
      table: "entregas",
      op: "order",
      args: ["created_at", { ascending: false }],
    });
    expect(orders).toContainEqual({
      table: "clientes",
      op: "order",
      args: ["razao_social"],
    });
    expect(orders).toContainEqual({
      table: "transportadoras_publicas",
      op: "order",
      args: ["nome_fantasia"],
    });
  });

  it("rota desconhecida não dispara nenhuma consulta", () => {
    const { result } = renderHookWithQuery(() => usePrefetch(), client);
    const spy = vi.spyOn(client, "prefetchQuery");
    result.current.prefetch("/nao-existe");
    expect(spy).not.toHaveBeenCalled();
    expect(h.calls).toEqual([]);
  });

  it("não refaz a consulta quando já há dados em cache", () => {
    client.setQueryData(["entregas"], [{ id: "cacheado" }]);
    const { result } = renderHookWithQuery(() => usePrefetch(), client);
    const spy = vi.spyOn(client, "prefetchQuery");

    result.current.prefetch("/envios");

    expect(spy).not.toHaveBeenCalled();
    expect(h.calls).toEqual([]);
    expect(client.getQueryData(["entregas"])).toEqual([{ id: "cacheado" }]);
  });

  it("mantém a mesma função prefetch entre renders", () => {
    const { result, rerender } = renderHookWithQuery(
      () => usePrefetch(),
      client,
    );
    const primeira = result.current.prefetch;
    rerender();
    expect(result.current.prefetch).toBe(primeira);
  });
});
