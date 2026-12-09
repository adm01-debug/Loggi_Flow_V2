import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// UPDATE de `conciliacoes` e de `conciliacao_itens_importados` e so para admin.
// Os totais do cabecalho eram gravados sem conferir o resultado: com o RLS
// escondendo a linha (zero linhas, `error` nulo) a tela avisava "itens
// importados" / "item atualizado" e o cabecalho ficava sem os totais.

const { toastSuccess, toastError, banco } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  banco: {
    conciliacoes: { error: null as unknown, count: 1 as number | null },
    itens: { error: null as unknown, count: 1 as number | null },
    upsert: { error: null as unknown },
    updateCalls: [] as Array<{ tabela: string; opcoes: unknown }>,
  },
}));

vi.mock("@/integrations/supabase/client", () => {
  const criarBuilder = (tabela: string) => {
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: () => builder,
      is: () => builder,
      not: () => builder,
      gte: () => builder,
      lte: () => builder,
      limit: () => builder,
      order: () => builder,
      insert: () => Promise.resolve({ error: null }),
      upsert: () => Promise.resolve(banco.upsert),
      update: (_dados: unknown, opcoes?: unknown) => {
        banco.updateCalls.push({ tabela, opcoes });
        const resultado =
          tabela === "conciliacoes" ? banco.conciliacoes : banco.itens;
        return { eq: () => Promise.resolve(resultado) };
      },
      then: (aceita: (v: unknown) => unknown) =>
        Promise.resolve({ data: [], error: null }).then(aceita),
    };
    return builder;
  };
  return { supabase: { from: (tabela: string) => criarBuilder(tabela) } };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

vi.mock("@/lib/conciliacaoImport", () => ({
  readSheetRows: () => Promise.resolve([{ valor: 10 }]),
  parseImportRows: () => ({
    itens: [{ conciliacao_id: "c1", valor: 10 }],
    valoresIlegiveis: [],
  }),
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: [], isLoading: false }),
}));

import { useConciliacao, type Conciliacao } from "./useConciliacao";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderHook(() => useConciliacao(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

const arquivo = new File(["x"], "fatura.csv");

describe("useConciliacao — totais do cabeçalho não passam em silêncio", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    banco.conciliacoes = { error: null, count: 1 };
    banco.itens = { error: null, count: 1 };
    banco.upsert = { error: null };
    banco.updateCalls = [];
  });

  it("importar: cabeçalho gravado pede count exact e avisa sucesso", async () => {
    const { result } = montar();
    await act(async () => {
      await result.current.importFile(arquivo, "c1");
    });
    expect(banco.updateCalls).toContainEqual({
      tabela: "conciliacoes",
      opcoes: { count: "exact" },
    });
    expect(toastSuccess).toHaveBeenCalledWith("1 itens importados!");
  });

  it("importar: zero linhas no cabeçalho vira erro e não avisa sucesso", async () => {
    banco.conciliacoes = { error: null, count: 0 };
    const { result } = montar();
    await act(async () => {
      await result.current.importFile(arquivo, "c1").catch(() => undefined);
    });
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining("nada foi alterado"),
    );
  });

  it("conciliar item: zero linhas nos totais vira erro e não avisa sucesso", async () => {
    banco.conciliacoes = { error: null, count: 0 };
    const { result } = montar();
    act(() => {
      result.current.setSelectedConciliacao({ id: "c1" } as Conciliacao);
    });
    await act(async () => {
      await result.current.manualMatch
        .mutateAsync({ itemId: "i1", status: "ignorado" })
        .catch(() => undefined);
    });
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining("nada foi alterado"),
    );
  });

  it("conciliar item: totais gravados avisam sucesso", async () => {
    const { result } = montar();
    act(() => {
      result.current.setSelectedConciliacao({ id: "c1" } as Conciliacao);
    });
    await act(async () => {
      await result.current.manualMatch.mutateAsync({
        itemId: "i1",
        status: "ignorado",
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith("Item atualizado!");
  });
});
