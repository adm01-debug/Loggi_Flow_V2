import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import {
  slugDoNome,
  useCriarOrganizacao,
  useExcluirOrganizacao,
  useOrganizacoes,
  useRenomearOrganizacao,
  useVincularPerfilAOrganizacao,
} from "./useOrganizacoes";

/**
 * Medido em 2026-12-17: `organizations` era a única tabela base do schema
 * `public` sem nenhum consumidor (código, função do banco ou view), ainda que
 * com FK entrante de `profiles` e `fretes_internos` e três policies ativas.
 * Estes testes fecham o contrato da tela: contagem de usuários por organização,
 * a lista de quem está sem organização (o perfil que não consegue lançar frete
 * interno) e o slug derivado do nome.
 */

const estado = vi.hoisted(() => ({
  inserts: [] as Record<string, unknown>[],
  erroInsert: null as { message: string } | null,
  updates: [] as {
    tabela: string;
    payload: Record<string, unknown>;
    id?: string;
  }[],
  linhasAtualizadas: 1,
  erroUpdate: null as { message: string } | null,
  deletes: [] as { tabela: string; id: string; opcoes: unknown }[],
  erroDelete: null as { message: string; code?: string } | null,
}));

vi.mock("@/integrations/supabase/client", () => {
  interface Chain {
    select: () => Chain;
    order: () => Chain;
    limit: () => Chain;
    then: (aceitar: (valor: unknown) => unknown) => Promise<unknown>;
  }
  const DADOS: Record<string, unknown[]> = {
    organizations: [
      {
        id: "org-1",
        name: "Promo Brindes",
        slug: "promo-brindes",
        created_at: "2026-01-01T00:00:00Z",
      },
      { id: "org-2", name: "Vazia", slug: "vazia", created_at: null },
    ],
    profiles: [
      {
        id: "p-1",
        email: "a@x.com",
        full_name: "Ana",
        cargo: "Op",
        organization_id: "org-1",
      },
      {
        id: "p-2",
        email: "b@x.com",
        full_name: "Bia",
        cargo: null,
        organization_id: "org-1",
      },
      {
        id: "p-3",
        email: "c@x.com",
        full_name: null,
        cargo: null,
        organization_id: null,
      },
    ],
  };
  const criarChain = (tabela: string): Chain => {
    const chain: Chain = {
      select: () => chain,
      order: () => chain,
      limit: () => chain,
      then: (aceitar) =>
        Promise.resolve(
          aceitar({ data: DADOS[tabela] ?? [], error: null }),
        ) as Promise<unknown>,
    };
    return chain;
  };
  return {
    supabase: {
      from: (tabela: string) => ({
        select: () => criarChain(tabela),
        insert: (payload: Record<string, unknown>) => {
          estado.inserts.push(payload);
          return Promise.resolve({ error: estado.erroInsert });
        },
        update: (payload: Record<string, unknown>) => {
          const registro: {
            tabela: string;
            payload: Record<string, unknown>;
            id?: string;
          } = {
            tabela,
            payload,
          };
          estado.updates.push(registro);
          const resultado = {
            data: Array.from({ length: estado.linhasAtualizadas }, () => ({
              id: registro.id,
            })),
            error: estado.erroUpdate,
          };
          const selecao = {
            limit: () => Promise.resolve(resultado),
            then: (aceitar: (r: typeof resultado) => unknown) =>
              Promise.resolve(aceitar(resultado)),
          };
          const chain = {
            eq: (_coluna: string, id: string) => {
              registro.id = id;
              return chain;
            },
            select: () => selecao,
            // `update(..., { count: "exact" }).eq()` é aguardado direto.
            then: (aceitar: (r: unknown) => unknown) =>
              Promise.resolve(
                aceitar({
                  error: estado.erroUpdate,
                  count: estado.linhasAtualizadas,
                }),
              ),
          };
          return chain;
        },
        delete: (opcoes: unknown) => ({
          eq: (_coluna: string, id: string) => {
            estado.deletes.push({ tabela, id, opcoes });
            return Promise.resolve({
              error: estado.erroDelete,
              count: estado.linhasAtualizadas,
            });
          },
        }),
      }),
    },
  };
});

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  estado.inserts = [];
  estado.erroInsert = null;
  estado.updates = [];
  estado.linhasAtualizadas = 1;
  estado.erroUpdate = null;
  estado.deletes = [];
  estado.erroDelete = null;
});

describe("slugDoNome", () => {
  it("tira acento, espaço e maiúscula", () => {
    expect(slugDoNome("Promo Brindes")).toBe("promo-brindes");
    expect(slugDoNome("Operação São Paulo")).toBe("operacao-sao-paulo");
    expect(slugDoNome("  --Teste--  ")).toBe("teste");
  });

  it("devolve vazio quando não sobra letra nem número", () => {
    expect(slugDoNome("!!!")).toBe("");
    expect(slugDoNome("   ")).toBe("");
  });
});

describe("useOrganizacoes", () => {
  it("conta usuários por organização e separa quem está sem nenhuma", async () => {
    const { result } = renderHookWithQuery(() => useOrganizacoes());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.organizacoes).toEqual([
      {
        id: "org-1",
        nome: "Promo Brindes",
        slug: "promo-brindes",
        criadaEm: "2026-01-01T00:00:00Z",
        usuarios: 2,
      },
      {
        id: "org-2",
        nome: "Vazia",
        slug: "vazia",
        criadaEm: null,
        usuarios: 0,
      },
    ]);
    expect(result.current.data?.semOrganizacao).toEqual([
      { id: "p-3", email: "c@x.com", nome: null, cargo: null },
    ]);
  });
});

describe("useCriarOrganizacao", () => {
  it("grava nome limpo e slug derivado", async () => {
    const { result } = renderHookWithQuery(() => useCriarOrganizacao());

    result.current.mutate("  Operação São Paulo  ");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(estado.inserts).toEqual([
      { name: "Operação São Paulo", slug: "operacao-sao-paulo" },
    ]);
  });

  it("recusa nome sem letra nem número antes de ir ao banco", async () => {
    const { result } = renderHookWithQuery(() => useCriarOrganizacao());

    result.current.mutate("!!!");

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(estado.inserts).toEqual([]);
  });

  it("erro do banco não vira sucesso silencioso", async () => {
    estado.erroInsert = {
      message: "duplicate key value violates unique constraint",
    };
    const { result } = renderHookWithQuery(() => useCriarOrganizacao());

    result.current.mutate("Promo Brindes");

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe("useVincularPerfilAOrganizacao", () => {
  it("grava a organização no perfil e devolve sucesso", async () => {
    const { result } = renderHookWithQuery(() =>
      useVincularPerfilAOrganizacao(),
    );

    result.current.mutate({ perfilId: "p-3", organizacaoId: "org-2" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(estado.updates).toEqual([
      {
        tabela: "profiles",
        payload: { organization_id: "org-2" },
        id: "p-3",
      },
    ]);
  });

  it("update que não altera nenhuma linha é erro, não sucesso silencioso", async () => {
    estado.linhasAtualizadas = 0;
    const { result } = renderHookWithQuery(() =>
      useVincularPerfilAOrganizacao(),
    );

    result.current.mutate({ perfilId: "p-3", organizacaoId: "org-1" });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toContain("papel admin");
  });

  it("erro do banco (sem policy) não vira sucesso", async () => {
    estado.erroUpdate = { message: "permission denied for table profiles" };
    const { result } = renderHookWithQuery(() =>
      useVincularPerfilAOrganizacao(),
    );

    result.current.mutate({ perfilId: "p-3", organizacaoId: "org-1" });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe("useRenomearOrganizacao", () => {
  it("grava nome limpo e slug novo na organização certa", async () => {
    const { result } = renderHookWithQuery(() => useRenomearOrganizacao());

    result.current.mutate({ id: "org-2", nome: "  Filial Sul " });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(estado.updates).toEqual([
      {
        tabela: "organizations",
        payload: { name: "Filial Sul", slug: "filial-sul" },
        id: "org-2",
      },
    ]);
  });

  it("zero linha (RLS filtrou) é erro, não sucesso", async () => {
    estado.linhasAtualizadas = 0;
    const { result } = renderHookWithQuery(() => useRenomearOrganizacao());

    result.current.mutate({ id: "org-2", nome: "Filial Sul" });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toContain("nada foi alterado");
  });

  it("recusa nome sem letra nem número antes de ir ao banco", async () => {
    const { result } = renderHookWithQuery(() => useRenomearOrganizacao());

    result.current.mutate({ id: "org-2", nome: "!!!" });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(estado.updates).toEqual([]);
  });
});

describe("useExcluirOrganizacao", () => {
  it("exclui a organização pedindo a contagem de linhas", async () => {
    const { result } = renderHookWithQuery(() => useExcluirOrganizacao());

    result.current.mutate("org-2");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(estado.deletes).toEqual([
      { tabela: "organizations", id: "org-2", opcoes: { count: "exact" } },
    ]);
  });

  it("zero linha (RLS filtrou) é erro, não sucesso", async () => {
    estado.linhasAtualizadas = 0;
    const { result } = renderHookWithQuery(() => useExcluirOrganizacao());

    result.current.mutate("org-2");

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toContain("nada foi alterado");
  });

  it("organização em uso (FK) explica o motivo em português", async () => {
    estado.erroDelete = {
      message: "update or delete violates foreign key constraint",
      code: "23503",
    };
    const { result } = renderHookWithQuery(() => useExcluirOrganizacao());

    result.current.mutate("org-1");

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toContain("ligados");
  });
});
