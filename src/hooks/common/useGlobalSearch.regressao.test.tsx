import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";

const h = vi.hoisted(() => ({
  tables: {} as Record<string, unknown[] | null>,
  calls: [] as { table: string; op: string; args: unknown[] }[],
}));

// Etapa 131/183: o hook filtra telas por papel via useAuth.
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: true }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const op of ["select", "is", "or", "limit"]) {
        chain[op] = (...args: unknown[]) => {
          h.calls.push({ table, op, args });
          return chain;
        };
      }
      chain.then = (resolve: (v: unknown) => unknown) =>
        Promise.resolve({ data: h.tables[table] ?? null }).then(resolve);
      return chain;
    },
  },
}));

import { useGlobalSearch } from "./useGlobalSearch";

const TABELAS = [
  "entregas",
  "coletas",
  "clientes",
  "fornecedores",
  "transportadoras_publicas",
];

function filtrosOr(table: string) {
  return h.calls
    .filter((c) => c.table === table && c.op === "or")
    .map((c) => String(c.args[0]));
}

beforeEach(() => {
  h.tables = {};
  h.calls = [];
});

describe("useGlobalSearch - termo digitado no filtro PostgREST", () => {
  it("vírgula, parêntese e ponto ficam literais dentro de aspas duplas", async () => {
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    act(() => result.current.setQuery("a,b).c("));

    await waitFor(() => {
      for (const t of TABELAS) expect(filtrosOr(t)).toHaveLength(1);
    });

    for (const t of TABELAS) {
      const filtro = filtrosOr(t)[0];
      // cada condição carrega o termo inteiro entre aspas: sem as aspas a
      // vírgula criaria uma condição extra e o parêntese fecharia o or(...)
      expect(filtro.match(/ilike\."%a,b\)\.c\(%"/g)).toHaveLength(3);
      expect(filtro.split('"%a,b).c(%"')).toHaveLength(4);
    }
  });

  it("aspas duplas e barra invertida do termo são escapadas com barra", async () => {
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    act(() => result.current.setQuery('x"y\\z'));

    await waitFor(() => expect(filtrosOr("entregas")).toHaveLength(1));

    expect(filtrosOr("entregas")[0]).toBe(
      'numero_entrega.ilike."%x\\"y\\\\z%",endereco_entrega.ilike."%x\\"y\\\\z%",codigo_rastreamento.ilike."%x\\"y\\\\z%"',
    );
  });

  it("transportadora sem nome_fantasia usa a razão social como título", async () => {
    h.tables = {
      transportadoras_publicas: [
        { id: "t1", razao_social: "Transp SA", nome_fantasia: null },
      ],
    };
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    act(() => result.current.setQuery("transp"));

    await waitFor(() =>
      expect(result.current.results.find((r) => r.id === "t1")?.title).toBe(
        "Transp SA",
      ),
    );
  });
});
