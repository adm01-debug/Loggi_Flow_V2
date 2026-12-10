import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// `feature_flags.financial_reconciliation_enabled` existia no banco e nenhum
// codigo a lia: com o modulo desligado nas configuracoes o sistema seguia
// criando conciliacao, importando planilha, conciliando item e excluindo.

const { insertMock, updateMock, deleteMock, lerPlanilhaMock } = vi.hoisted(
  () => ({
    insertMock: vi.fn(),
    updateMock: vi.fn(),
    deleteMock: vi.fn(),
    lerPlanilhaMock: vi.fn(),
  }),
);

vi.mock("@/integrations/supabase/client", () => {
  const criarBuilder = () => {
    const vazio = { data: [], error: null };
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: () => builder,
      is: () => builder,
      not: () => builder,
      gte: () => builder,
      lte: () => builder,
      limit: () => builder,
      order: () => builder,
      single: () => Promise.resolve({ data: { id: "c1" }, error: null }),
      insert: (...args: unknown[]) => {
        insertMock(...args);
        return {
          select: () => ({
            single: () => Promise.resolve({ data: { id: "c1" }, error: null }),
          }),
          then: (aceita: (v: unknown) => unknown) =>
            Promise.resolve({ error: null }).then(aceita),
        };
      },
      update: (...args: unknown[]) => {
        updateMock(...args);
        return { eq: () => Promise.resolve({ error: null }) };
      },
      delete: () => {
        deleteMock();
        return { eq: () => Promise.resolve({ error: null }) };
      },
      then: (aceita: (v: unknown) => unknown) =>
        Promise.resolve(vazio).then(aceita),
    };
    return builder;
  };
  return { supabase: { from: () => criarBuilder() } };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/conciliacaoImport", () => ({
  readSheetRows: lerPlanilhaMock,
  parseImportRows: () => ({
    itens: [{ conciliacao_id: "c1", valor: 10 }],
    valoresIlegiveis: [],
  }),
}));

const flags = vi.hoisted(() => ({
  linhas: [] as Array<{ key: string; is_enabled: boolean }>,
  carregando: false,
}));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({
    flags: flags.linhas,
    isLoading: flags.carregando,
  }),
}));

import { useConciliacao } from "./useConciliacao";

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

const DESATIVADO = "Conciliação financeira desativada nas configurações";

describe("useConciliacao — flag financial_reconciliation_enabled", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.carregando = false;
    flags.linhas = [
      { key: "financial_reconciliation_enabled", is_enabled: true },
    ];
    lerPlanilhaMock.mockResolvedValue([{ valor: 10 }]);
  });

  it("com a flag ligada, criar conciliação continua gravando", async () => {
    const { result } = montar();
    await result.current.createConciliacao.mutateAsync({
      tipo: "faturas_entregas",
      nome: "Dezembro",
    });
    expect(insertMock).toHaveBeenCalled();
  });

  it("flag ausente no banco não desliga o módulo", () => {
    flags.linhas = [];
    const { result } = montar();
    expect(result.current.conciliacaoAtiva).toBe(true);
  });

  it("com a flag desligada, o módulo conta como inativo", () => {
    flags.linhas = [
      { key: "financial_reconciliation_enabled", is_enabled: false },
    ];
    const { result } = montar();
    expect(result.current.conciliacaoAtiva).toBe(false);
  });

  it("com a flag desligada, nenhuma conciliação é criada nem importada", async () => {
    flags.linhas = [
      { key: "financial_reconciliation_enabled", is_enabled: false },
    ];
    const { result } = montar();
    await expect(
      result.current.createConciliacao.mutateAsync({
        tipo: "faturas_entregas",
        nome: "Dezembro",
      }),
    ).rejects.toThrow(DESATIVADO);
    await expect(
      result.current.importFile(new File([""], "f.csv"), "c1"),
    ).rejects.toThrow(DESATIVADO);
    expect(lerPlanilhaMock).not.toHaveBeenCalled();
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("com a flag desligada, nenhum item é conciliado e nada é finalizado ou excluído", async () => {
    flags.linhas = [
      { key: "financial_reconciliation_enabled", is_enabled: false },
    ];
    const { result } = montar();
    await expect(result.current.autoMatch.mutateAsync("c1")).rejects.toThrow(
      DESATIVADO,
    );
    await expect(
      result.current.manualMatch.mutateAsync({
        itemId: "i1",
        status: "ignorado",
      }),
    ).rejects.toThrow(DESATIVADO);
    await expect(
      result.current.finalizeConciliacao.mutateAsync("c1"),
    ).rejects.toThrow(DESATIVADO);
    await expect(
      result.current.deleteConciliacao.mutateAsync("c1"),
    ).rejects.toThrow(DESATIVADO);
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it("enquanto as flags carregam, nada é gravado", async () => {
    flags.carregando = true;
    const { result } = montar();
    await expect(
      result.current.createConciliacao.mutateAsync({
        tipo: "faturas_entregas",
        nome: "Dezembro",
      }),
    ).rejects.toThrow("Verificando se a conciliação está ativa");
    expect(insertMock).not.toHaveBeenCalled();
  });
});
