import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { withQuery } from "@/test/renderWithQuery";
import { CHAVE_ORIGENS } from "@/lib/rodonaves/origens";
import {
  useCaixasPadrao,
  useExcluirCadastro,
  useOrigensDespacho,
  useSalvarCadastro,
} from "./useCadastrosCotacao";

const { estado } = vi.hoisted(() => ({
  estado: {
    linhas: {},
    erroLeitura: null,
    escrita: { error: null, count: 1 },
    chamadas: [],
  } as import("@/test/supabaseCadastros").EstadoCadastros,
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { criarSupabaseCadastros } = await import("@/test/supabaseCadastros");
  return { supabase: criarSupabaseCadastros(estado) };
});
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const ORIGEM = {
  id: "o-1",
  nome: "Galpão",
  uf: "SP",
  cep: "01310100",
  cnpj: "11222333000181",
};

const chamadas = (metodo: string) =>
  estado.chamadas.filter((c) => c.metodo === metodo);

beforeEach(() => {
  localStorage.clear();
  estado.linhas = {};
  estado.erroLeitura = null;
  estado.escrita = { error: null, count: 1 };
  estado.chamadas = [];
  vi.clearAllMocks();
});

describe("leitura dos cadastros", () => {
  it("lê só o que não foi excluído", async () => {
    estado.linhas = { caixas_padrao: [{ id: "c-1", nome: "P" }] };
    const { result } = renderHook(() => useCaixasPadrao(), {
      wrapper: withQuery(),
    });
    expect(result.current.situacao).toBe("carregando");
    await waitFor(() => expect(result.current.situacao).toBe("pronto"));
    expect(result.current.itens).toHaveLength(1);
    expect(chamadas("is")[0].args).toEqual(["deleted_at", null]);
  });

  it("trata tabela que ainda não existe como ausente, sem erro", async () => {
    estado.erroLeitura = { code: "PGRST205", message: "not found" };
    const { result } = renderHook(() => useCaixasPadrao(), {
      wrapper: withQuery(),
    });
    await waitFor(() => expect(result.current.situacao).toBe("ausente"));
    expect(result.current.erro).toBeNull();
  });

  it("outra falha de leitura vira erro", async () => {
    estado.erroLeitura = { code: "42501", message: "permission denied" };
    const { result } = renderHook(() => useCaixasPadrao(), {
      wrapper: withQuery(),
    });
    await waitFor(() => expect(result.current.situacao).toBe("erro"));
  });
});

describe("useOrigensDespacho", () => {
  const salvaNoNavegador = () =>
    localStorage.setItem(
      CHAVE_ORIGENS,
      JSON.stringify({
        "207": { cep: "02000000", cnpj: "11222333000181" },
      }),
    );

  it("sem tabela no banco, segue com o cadastro do navegador", async () => {
    salvaNoNavegador();
    estado.erroLeitura = { code: "PGRST205", message: "not found" };
    const { result } = renderHook(() => useOrigensDespacho(), {
      wrapper: withQuery(),
    });
    await waitFor(() => expect(result.current.situacao).toBe("ausente"));
    expect(result.current.doBanco).toBe(false);
    expect(result.current.origens[0]).toMatchObject({
      id: "207",
      cep: "02000000",
    });
  });

  it("mantém a mesma lista entre renderizações", async () => {
    const { result, rerender } = renderHook(() => useOrigensDespacho(), {
      wrapper: withQuery(),
    });
    await waitFor(() => expect(result.current.situacao).toBe("pronto"));
    const antes = result.current.origens;
    rerender();
    expect(result.current.origens).toBe(antes);
  });

  it("com origem no banco, ela substitui a do navegador", async () => {
    salvaNoNavegador();
    estado.linhas = { origens_despacho: [ORIGEM] };
    const { result } = renderHook(() => useOrigensDespacho(), {
      wrapper: withQuery(),
    });
    await waitFor(() => expect(result.current.doBanco).toBe(true));
    expect(result.current.origens).toEqual([ORIGEM]);
  });
});

describe("escrita nos cadastros", () => {
  const salvar = () =>
    renderHook(() => useSalvarCadastro("origens_despacho"), {
      wrapper: withQuery(),
    }).result;
  const excluir = () =>
    renderHook(() => useExcluirCadastro("caixas_padrao"), {
      wrapper: withQuery(),
    }).result;

  it("cadastra com insert", async () => {
    const result = salvar();
    await act(() => result.current.mutateAsync({ dados: { nome: "X" } }));
    expect(chamadas("insert")[0]).toMatchObject({
      tabela: "origens_despacho",
      args: [{ nome: "X" }],
    });
    expect(toast.success).toHaveBeenCalledWith("Cadastro salvo.");
  });

  it("altera pelo id, contando as linhas", async () => {
    const result = salvar();
    await act(() =>
      result.current.mutateAsync({ id: "o-1", dados: { nome: "Y" } }),
    );
    expect(chamadas("update")[0].args).toEqual([
      { nome: "Y" },
      { count: "exact" },
    ]);
    expect(chamadas("eq")[0].args).toEqual(["id", "o-1"]);
  });

  it("não anuncia sucesso quando o banco não altera linha nenhuma", async () => {
    estado.escrita = { error: null, count: 0 };
    const result = salvar();
    await act(() =>
      result.current
        .mutateAsync({ id: "o-1", dados: {} })
        .catch(() => undefined),
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });

  it("explica nome repetido", async () => {
    estado.escrita = {
      error: { code: "23505", message: "duplicate key" },
      count: null,
    };
    const result = salvar();
    await act(() =>
      result.current.mutateAsync({ dados: {} }).catch(() => undefined),
    );
    expect(toast.error).toHaveBeenCalledWith(
      "Já existe um cadastro com este nome.",
    );
  });

  it("exclui logicamente, sem DELETE", async () => {
    const result = excluir();
    await act(() => result.current.mutateAsync("c-1"));
    expect(chamadas("delete")).toHaveLength(0);
    const [valores] = chamadas("update")[0].args as [{ deleted_at: string }];
    expect(valores.deleted_at).toEqual(expect.any(String));
    expect(toast.success).toHaveBeenCalledWith("Cadastro excluído.");
  });

  it("exclusão barrada pelo RLS vira erro", async () => {
    estado.escrita = { error: null, count: 0 };
    const result = excluir();
    await act(() => result.current.mutateAsync("c-1").catch(() => undefined));
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });
});
