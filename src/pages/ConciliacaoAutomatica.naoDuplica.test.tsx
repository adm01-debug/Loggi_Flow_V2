import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// E590: rodar a conciliacao automatica de novo nao pode apontar uma segunda
// fatura para a mesma entrega. A entrega e1 ja pertence ao item i-antigo
// (conciliado). O item i-novo tem o mesmo valor, entao antes da correcao ele
// casava com e1 de novo e as duas faturas ficavam na mesma entrega = pagamento
// duplicado.

const banco = vi.hoisted(() => ({
  entregas: [
    {
      id: "e1",
      numero_entrega: "E-1",
      valor_frete: 100,
      nf_remessa: null,
      status: "entregue",
      transportadora: { nome_fantasia: "Rodonaves" },
    },
  ],
  itens: [
    {
      id: "i-antigo",
      status: "conciliado",
      valor: 100,
      transportadora_nome: "Rodonaves",
      referencia_externa: null,
      data_documento: "2026-01-01",
      created_at: "2026-01-01",
      item_sistema_id: "e1",
    },
    {
      id: "i-novo",
      status: "pendente",
      valor: 100,
      transportadora_nome: "Rodonaves",
      referencia_externa: null,
      data_documento: "2026-01-02",
      created_at: "2026-01-02",
      item_sistema_id: null,
    },
  ],
  gravados: [] as { id: string; item_sistema_id: string | null }[],
  falharConferencia: false,
}));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = (tabela: string) => {
    const filtros: Record<string, unknown> = {};
    let naoNulo = false;
    const builder: Record<string, unknown> = {
      select: () => builder,
      is: () => builder,
      not: () => {
        naoNulo = true;
        return builder;
      },
      eq: (campo: string, valor: unknown) => {
        filtros[campo] = valor;
        return builder;
      },
      in: () => builder,
      order: () => builder,
      limit: () => {
        if (tabela === "entregas") {
          return Promise.resolve({ data: banco.entregas, error: null });
        }
        // A consulta de pendentes (:conciliacao-itens) traz so pendente, como
        // o .eq("status","pendente") real.
        let linhas = banco.itens.slice();
        if (filtros.status !== undefined) {
          linhas = linhas.filter((i) => i.status === filtros.status);
        }
        if (naoNulo) {
          if (banco.falharConferencia) {
            return Promise.resolve({ data: null, error: { message: "boom" } });
          }
          linhas = linhas.filter((i) => i.item_sistema_id !== null);
        }
        return Promise.resolve({ data: linhas, error: null });
      },
      upsert: (linhas: { id: string; item_sistema_id: string | null }[]) => {
        banco.gravados.push(...linhas);
        return Promise.resolve({ error: null });
      },
    };
    return builder;
  };
  return { supabase: { from: (t: string) => consulta(t) } };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

const { toast } = await import("sonner");

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/components/common/PageHeader", () => ({
  PageHeader: ({ actions }: { actions?: React.ReactNode }) => (
    <div>{actions}</div>
  ),
}));

import ConciliacaoAutomatica from "./ConciliacaoAutomatica";

describe("ConciliacaoAutomatica - nao concilia a mesma entrega duas vezes (E590)", () => {
  it("item pendente de valor igual a uma entrega ja conciliada fica sem match", async () => {
    banco.gravados = [];
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <ConciliacaoAutomatica />
      </QueryClientProvider>,
    );

    const botao = await screen.findByRole("button", {
      name: /Executar Concilia/i,
    });
    await waitFor(() => expect((botao as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(botao);

    await waitFor(() => expect(banco.gravados.length).toBeGreaterThan(0), {
      timeout: 4000,
    });
    // e1 ja esta presa ao item conciliado i-antigo (fora desta leva). Nenhuma
    // linha pode aponta-la de novo: item novo fica sem match.
    const apontandoParaE1 = banco.gravados.filter(
      (g) => g.item_sistema_id === "e1",
    );
    expect(apontandoParaE1).toHaveLength(0);
  });

  it("item que casa com entrega ja conciliada avisa que a fatura e duplicada", async () => {
    banco.gravados = [];
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <ConciliacaoAutomatica />
      </QueryClientProvider>,
    );

    const botao = await screen.findByRole("button", {
      name: /Executar Concilia/i,
    });
    await waitFor(() => expect((botao as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(botao);

    // "Sem Match" sozinho fazia o operador procurar erro de importacao quando
    // o caso e fatura duplicada. A tela tem de nomear a entrega ja conciliada.
    await screen.findByText(/Já conciliada em outra fatura/i, undefined, {
      timeout: 4000,
    });
    expect(screen.getByText(/Já conciliada em outra fatura/i)).toBeTruthy();
    expect(toast.success).toHaveBeenCalledWith(
      expect.stringContaining("já estava conciliada em outra fatura"),
    );
    // O aviso e so de leitura: nada e reapontado para a entrega ocupada.
    expect(banco.gravados.filter((g) => g.item_sistema_id === "e1")).toHaveLength(
      0,
    );
  });

  it("se a conferencia de entregas ja conciliadas falha, nada e gravado", async () => {
    banco.gravados = [];
    banco.falharConferencia = true;
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <ConciliacaoAutomatica />
      </QueryClientProvider>,
    );

    const botao = await screen.findByRole("button", {
      name: /Executar Concilia/i,
    });
    await waitFor(() => expect((botao as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(botao);

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(banco.gravados).toHaveLength(0);
    banco.falharConferencia = false;
  });
});
