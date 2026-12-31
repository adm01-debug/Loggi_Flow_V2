// Etapa 130 — os quatro estados da tela de Conciliação Financeira.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { Resposta } from "@/test/estadosDeTela.mock";

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, Resposta | Resposta[]>,
}));

vi.mock("@/components/layout/MainLayout", async () => {
  const { Provedores } = await import("@/test/estadosDeTela.mock");
  return { MainLayout: Provedores };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    user: { id: "u1" },
    profile: null,
    loading: false,
    isAdmin: false,
  }),
}));

// A tela so libera a conciliacao quando a flag esta ligada; o duble a deixa ligada.
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: [], isLoading: false }),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { dubleDoSupabase } = await import("@/test/estadosDeTela.mock");
  return {
    supabase: dubleDoSupabase(
      (estado as { respostas: Record<string, Resposta | Resposta[]> }).respostas,
    ),
  };
});

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => vi.fn(),
  ConfirmProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import ConciliacaoFinanceira from "@/pages/ConciliacaoFinanceira";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ConciliacaoFinanceira />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const UMA_CONCILIACAO = {
  id: "c1",
  nome: "Fechamento janeiro",
  transportadora_id: null,
  periodo_inicio: "2026-01-01",
  periodo_fim: "2026-01-31",
  status: "rascunho",
  total_itens: 0,
  itens_conciliados: 0,
  itens_divergentes: 0,
  valor_total_sistema: 0,
  valor_total_planilha: 0,
  created_at: new Date("2026-01-02T10:00:00Z").toISOString(),
};

describe("Conciliação Financeira: os quatro estados (etapa 130)", () => {
  beforeEach(() => {
    for (const chave of Object.keys(estado.respostas)) delete estado.respostas[chave];
    (globalThis as unknown as { __limparFilaDuble?: () => void }).__limparFilaDuble?.();
  });

  it("carregando nao mostra o vazio antes da resposta", () => {
    Object.assign(estado.respostas, { conciliacoes: new Promise(() => {}) as Resposta });
    renderizar();
    expect(screen.queryByText("Nenhuma conciliação")).toBeNull();
  });

  it("erro mostra a falha com a acao de tentar de novo", async () => {
    Object.assign(estado.respostas, {
      conciliacoes: { data: null, error: new Error("falhou") },
    });
    renderizar();
    expect(
      await screen.findByText("Erro ao carregar conciliação financeira"),
    ).toBeInTheDocument();
  });

  it("vazio mostra que ainda nao ha conciliacao", async () => {
    Object.assign(estado.respostas, { conciliacoes: { data: [], error: null } });
    renderizar();
    expect(await screen.findByText("Nenhuma conciliação")).toBeInTheDocument();
  });

  it("cheio mostra a conciliacao vinda do banco", async () => {
    Object.assign(estado.respostas, {
      conciliacoes: { data: [UMA_CONCILIACAO], error: null },
    });
    renderizar();
    expect(await screen.findByText("Fechamento janeiro")).toBeInTheDocument();
  });

  // A policy de INSERT de `conciliacoes` e so de admin: o botao para operador
  // so levava a um erro de RLS. Ele ve o motivo, nao o botao.
  it("operador nao recebe o botao de criar conciliacao", async () => {
    Object.assign(estado.respostas, {
      conciliacoes: { data: [UMA_CONCILIACAO], error: null },
    });
    renderizar();
    await screen.findByText("Fechamento janeiro");
    expect(
      screen.queryByRole("button", { name: /Nova Concilia/i }),
    ).toBeNull();
    expect(screen.getByText(/restrito a administradores/i)).toBeInTheDocument();
  });
});