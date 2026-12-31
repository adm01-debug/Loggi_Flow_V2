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

import {
  getSearchTypeColor,
  getSearchTypeLabel,
  useGlobalSearch,
} from "./useGlobalSearch";

function callsFor(table: string, op: string) {
  return h.calls.filter((c) => c.table === table && c.op === op);
}

beforeEach(() => {
  h.tables = {};
  h.calls = [];
});

describe("useGlobalSearch - estado básico", () => {
  it("começa vazio, fechado e sem consultar o banco", () => {
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    expect(result.current.query).toBe("");
    expect(result.current.isOpen).toBe(false);
    expect(result.current.isSearching).toBe(false);
    expect(result.current.results).toEqual([]);
    expect(result.current.totalResults).toBe(0);
    expect(result.current.hasResults).toBe(false);
    expect(h.calls).toEqual([]);
  });

  it("consulta menor que o mínimo (2) não dispara busca", () => {
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    act(() => result.current.setQuery("a"));
    expect(result.current.isSearching).toBe(false);
    expect(h.calls).toEqual([]);
    expect(result.current.results).toEqual([]);
  });

  it("respeita minQueryLength customizado e ignora espaços nas pontas", () => {
    const { result } = renderHookWithQuery(() =>
      useGlobalSearch({ minQueryLength: 4 }),
    );
    act(() => result.current.setQuery("  abc  "));
    expect(result.current.isSearching).toBe(false);
    act(() => result.current.setQuery("  abcd  "));
    expect(result.current.isSearching).toBe(true);
  });

  it("clearSearch limpa a consulta e fecha o painel", () => {
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    act(() => {
      result.current.setQuery("dash");
      result.current.setIsOpen(true);
    });
    expect(result.current.isOpen).toBe(true);
    act(() => result.current.clearSearch());
    expect(result.current.query).toBe("");
    expect(result.current.isOpen).toBe(false);
    expect(result.current.isSearching).toBe(false);
  });
});

describe("useGlobalSearch - paginas do sistema", () => {
  it("encontra paginas pelo titulo, sem diferenciar maiusculas", async () => {
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    act(() => result.current.setQuery("DASH"));
    await waitFor(() => expect(callsFor("entregas", "limit")).toHaveLength(1));

    // Etapa 136: telas vem do registro de rotas, com id `tela:<path>`.
    const pagina = result.current.results.find((r) => r.id === "tela:/");
    expect(pagina).toBeDefined();
    expect(pagina).toMatchObject({ type: "page", url: "/" });
    expect(pagina?.title.toLowerCase()).toContain("dash");
    expect(pagina?.icon).toBeDefined();
  });

  it("tambem casa pelo subtitulo (secao) da pagina", async () => {
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    act(() => result.current.setQuery("financ"));
    await waitFor(() => expect(callsFor("entregas", "limit")).toHaveLength(1));
    const ids = result.current.results.map((r) => r.id);
    expect(ids).toContain("tela:/conciliacao");
    const alvo = result.current.results.find((r) => r.id === "tela:/conciliacao");
    expect(alvo?.subtitle).toBe("Financeiro");
  });
});

describe("useGlobalSearch - consultas ao banco", () => {
  it("consulta as 5 tabelas com soft delete, filtro ilike e limite 5", async () => {
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    act(() => result.current.setQuery("  ABC  "));

    await waitFor(() => {
      for (const t of [
        "entregas",
        "coletas",
        "clientes",
        "fornecedores",
        "transportadoras_publicas",
      ]) {
        expect(callsFor(t, "limit")).toHaveLength(1);
      }
    });

    for (const t of [
      "entregas",
      "coletas",
      "clientes",
      "fornecedores",
      "transportadoras_publicas",
    ]) {
      expect(callsFor(t, "is")[0].args).toEqual(["deleted_at", null]);
      expect(callsFor(t, "limit")[0].args).toEqual([5]);
      expect(String(callsFor(t, "or")[0].args[0])).toContain("%abc%");
    }
    expect(callsFor("entregas", "or")[0].args[0]).toBe(
      "numero_entrega.ilike.\"%abc%\",endereco_entrega.ilike.\"%abc%\",codigo_rastreamento.ilike.\"%abc%\"",
    );
    expect(callsFor("coletas", "or")[0].args[0]).toBe(
      "numero_coleta.ilike.\"%abc%\",endereco_coleta.ilike.\"%abc%\",codigo_rastreamento.ilike.\"%abc%\"",
    );
    expect(callsFor("transportadoras_publicas", "select")[0].args[0]).toBe(
      "id, razao_social, nome_fantasia, cnpj",
    );
  });

  it("monta os resultados de cada tipo com título, subtítulo e URL", async () => {
    h.tables = {
      entregas: [
        {
          id: "e1",
          numero_entrega: "ENT-1",
          endereco_entrega: "Rua A, 10",
          status: "em_transito",
        },
      ],
      coletas: [
        {
          id: "c1",
          numero_coleta: "COL-1",
          endereco_coleta: "Rua B, 20",
          status: "pendente",
        },
      ],
      clientes: [
        {
          id: "cl1",
          razao_social: "Cliente SA",
          nome_fantasia: "Cliente Fantasia",
          cidade: "São Paulo",
          estado: "SP",
        },
        {
          id: "cl2",
          razao_social: "Só Razão",
          nome_fantasia: null,
          cidade: null,
          estado: "RJ",
        },
      ],
      fornecedores: [
        {
          id: "f1",
          razao_social: "Forn SA",
          nome_fantasia: "",
          cidade: "Recife",
          estado: null,
        },
      ],
      // A busca le a view: `transportadoras` nao devolve credencial.
      transportadoras_publicas: [
        { id: "t1", razao_social: "Transp LTDA", nome_fantasia: "Transp" },
      ],
    };
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    act(() => result.current.setQuery("zzz"));

    await waitFor(() => expect(result.current.totalResults).toBe(6));
    const byId = Object.fromEntries(
      result.current.results.map((r) => [r.id, r]),
    );

    expect(byId.e1).toMatchObject({
      type: "entrega",
      title: "ENT-1",
      subtitle: "Rua A, 10",
      status: "em_transito",
      url: "/envios/e1",
    });
    expect(byId.c1).toMatchObject({
      type: "coleta",
      title: "COL-1",
      subtitle: "Rua B, 20",
      status: "pendente",
      url: "/coletas/c1",
    });
    expect(byId.cl1).toMatchObject({
      type: "cliente",
      title: "Cliente Fantasia",
      subtitle: "São Paulo, SP",
      url: "/clientes",
    });
    expect(byId.cl2).toMatchObject({
      title: "Só Razão",
      subtitle: "RJ",
    });
    expect(byId.f1).toMatchObject({
      type: "fornecedor",
      title: "Forn SA",
      subtitle: "Recife",
      url: "/fornecedores",
    });
    expect(byId.t1).toMatchObject({
      type: "transportadora",
      title: "Transp",
      subtitle: "Transp LTDA",
      url: "/transportadoras",
    });
    expect(result.current.hasResults).toBe(true);
  });

  it("ordena páginas primeiro e depois entregas, coletas, clientes, fornecedores e transportadoras", async () => {
    h.tables = {
      entregas: [
        { id: "e1", numero_entrega: "N", endereco_entrega: "E", status: "x" },
      ],
      coletas: [
        { id: "c1", numero_coleta: "N", endereco_coleta: "E", status: "x" },
      ],
      clientes: [{ id: "cl1", razao_social: "R", nome_fantasia: "F" }],
      fornecedores: [{ id: "f1", razao_social: "R", nome_fantasia: "F" }],
      transportadoras_publicas: [{ id: "t1", razao_social: "R", nome_fantasia: "F" }],
    };
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    act(() => result.current.setQuery("envios"));

    await waitFor(() => expect(result.current.totalResults).toBe(6));
    expect(result.current.results.map((r) => r.type)).toEqual([
      "page",
      "entrega",
      "coleta",
      "cliente",
      "fornecedor",
      "transportadora",
    ]);
  });

  it("quando o banco devolve null usa lista vazia (só páginas)", async () => {
    h.tables = { entregas: null, coletas: null };
    const { result } = renderHookWithQuery(() => useGlobalSearch());
    act(() => result.current.setQuery("conciliacao"));
    await waitFor(() => expect(callsFor("coletas", "limit")).toHaveLength(1));
    await waitFor(() =>
      // Etapa 136: as duas telas de conciliacao passaram a ter rotulo. Elas
      // respondem pelo slug, e "conciliação" acentuado nao casa com a consulta.
      expect(result.current.results.map((r) => r.id)).toEqual([
        "tela:/conciliacao",
        "tela:/conciliacao-automatica",
      ]),
    );
  });
});

describe("getSearchTypeLabel / getSearchTypeColor", () => {
  it("traduz cada tipo para PT-BR", () => {
    expect(getSearchTypeLabel("entrega")).toBe("Entrega");
    expect(getSearchTypeLabel("coleta")).toBe("Coleta");
    expect(getSearchTypeLabel("cliente")).toBe("Cliente");
    expect(getSearchTypeLabel("fornecedor")).toBe("Fornecedor");
    expect(getSearchTypeLabel("transportadora")).toBe("Transportadora");
    expect(getSearchTypeLabel("ocorrencia")).toBe("Ocorrência");
    expect(getSearchTypeLabel("page")).toBe("Página");
  });

  it("devolve o próprio tipo quando desconhecido", () => {
    expect(getSearchTypeLabel("novo" as never)).toBe("novo");
  });

  it("devolve classes distintas por tipo e fallback para desconhecido", () => {
    expect(getSearchTypeColor("entrega")).toBe("bg-success/10 text-success");
    expect(getSearchTypeColor("coleta")).toBe("bg-info/10 text-info");
    expect(getSearchTypeColor("cliente")).toBe("bg-primary/10 text-primary");
    expect(getSearchTypeColor("fornecedor")).toBe("bg-warning/10 text-warning");
    expect(getSearchTypeColor("transportadora")).toBe(
      "bg-accent text-accent-foreground",
    );
    expect(getSearchTypeColor("ocorrencia")).toBe(
      "bg-destructive/10 text-destructive",
    );
    expect(getSearchTypeColor("page")).toBe(
      "bg-secondary text-secondary-foreground",
    );
    expect(getSearchTypeColor("novo" as never)).toBe(
      "bg-muted text-muted-foreground",
    );
  });
});
