import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useCostAlerts } from "./useCostAlerts";

type Linha = Record<string, unknown>;

const banco = vi.hoisted(() => ({
  isAdmin: true,
  alertas: [] as Linha[],
  entregas: [] as Linha[],
  notificacoes: [] as Linha[],
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" }, isAdmin: banco.isAdmin }),
}));
vi.mock("@/integrations/supabase/client", () => {
  const consulta = (tabela: string) => {
    const tabelas: Record<string, Linha[]> = {
      alertas_custo: banco.alertas,
      entregas: banco.entregas,
      notificacoes_custo: banco.notificacoes,
    };
    let linhas = tabelas[tabela] ?? [];
    let inserida: Linha | undefined;
    const q = {
      select: () => q,
      order: () => q,
      limit: () => q,
      gt: () => q,
      gte: () => q,
      lte: () => q,
      not: () => q,
      eq: (coluna: string, valor: unknown) => {
        linhas = linhas.filter((l) => !(coluna in l) || l[coluna] === valor);
        return q;
      },
      is: (coluna: string, valor: unknown) => {
        linhas = linhas.filter((l) => (l[coluna] ?? null) === valor);
        return q;
      },
      insert: (linha: Linha) => {
        inserida = { lida: false, ...linha };
        banco.notificacoes.push(inserida);
        return q;
      },
      single: () => Promise.resolve({ data: inserida, error: null }),
      then: (resolve: (v: { data: Linha[]; error: null }) => unknown) =>
        Promise.resolve({ data: linhas, error: null }).then(resolve),
    };
    return q;
  };
  return { supabase: { from: consulta } };
});

const montar = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useCostAlerts(), { wrapper });
};

const esperarCalculo = async (result: ReturnType<typeof montar>["result"]) => {
  await waitFor(() => expect(result.current.costCheckResults).toHaveLength(1));
};

const assentar = () => act(() => new Promise((r) => setTimeout(r, 20)));

describe("useCostAlerts - consumo e notificação de estouro", () => {
  beforeEach(() => {
    banco.isAdmin = true;
    banco.alertas = [
      {
        id: "a-1",
        tipo: "global",
        limite_mensal: 100,
        notificar_percentual: 80,
        ativo: true,
      },
    ];
    banco.entregas = [
      { id: "e-1", valor_frete: 120, deleted_at: null },
      { id: "e-2", valor_frete: 900, deleted_at: "2026-12-10T00:00:00Z" },
    ];
    banco.notificacoes = [];
  });

  it("não soma entrega excluída e gera a notificação uma única vez", async () => {
    const { result } = montar();
    await esperarCalculo(result);

    expect(result.current.costCheckResults[0]).toMatchObject({
      valor_atual: 120,
      status: "exceeded",
    });
    await waitFor(() => expect(banco.notificacoes).toHaveLength(1));
    expect(banco.notificacoes[0]).toMatchObject({
      alerta_id: "a-1",
      tipo_notificacao: "exceeded",
      valor_atual: 120,
    });

    await act(async () => {
      await result.current.checkCosts();
      await result.current.checkCosts();
    });
    await assentar();
    expect(banco.notificacoes).toHaveLength(1);
  });

  it("não recria a notificação que já foi lida", async () => {
    banco.notificacoes = [
      { alerta_id: "a-1", tipo_notificacao: "exceeded", lida: true },
    ];
    const { result } = montar();
    await esperarCalculo(result);
    await assentar();
    expect(banco.notificacoes).toHaveLength(1);
  });

  it("quem não é admin não grava notificação", async () => {
    banco.isAdmin = false;
    const { result } = montar();
    await esperarCalculo(result);
    await assentar();
    expect(banco.notificacoes).toHaveLength(0);
  });

  it("limite zero não vira percentual infinito nem notificação", async () => {
    banco.alertas = [{ ...banco.alertas[0], limite_mensal: 0 }];
    const { result } = montar();
    await esperarCalculo(result);
    await assentar();
    expect(result.current.costCheckResults[0].percentual).toBe(0);
    expect(banco.notificacoes).toHaveLength(0);
  });
});
