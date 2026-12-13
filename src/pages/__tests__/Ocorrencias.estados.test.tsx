// Etapa 130 — os quatro estados da tela de Ocorrências.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Provedores } from "@/test/estadosDeTela.mock";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { Resposta } from "@/test/estadosDeTela.mock";

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, Resposta | Resposta[]>,
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    user: { id: "u1" },
    profile: null,
    loading: false,
    isAdmin: false,
  }),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { dubleDoSupabase } = await import("@/test/estadosDeTela.mock");
  return {
    supabase: dubleDoSupabase(
      (estado as { respostas: Record<string, Resposta | Resposta[]> })
        .respostas,
    ),
  };
});

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => vi.fn(),
  ConfirmProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import Ocorrencias from "@/pages/Ocorrencias";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Provedores>
          <Ocorrencias />
        </Provedores>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const AUXILIARES = {
  coletas: { data: [], error: null },
  entregas: { data: [], error: null },
};

const UMA_OCORRENCIA = {
  id: "o1",
  tipo: "avaria",
  descricao: "Caixa amassada na coleta",
  resolvida: false,
  acao_tomada: null,
  fotos_urls: [],
  created_at: new Date("2026-01-02T10:00:00Z").toISOString(),
  coleta: null,
  entrega: null,
};

describe("Ocorrências: os quatro estados (etapa 130)", () => {
  beforeEach(() => {
    for (const chave of Object.keys(estado.respostas))
      delete estado.respostas[chave];
    (
      globalThis as unknown as { __limparFilaDuble?: () => void }
    ).__limparFilaDuble?.();
  });

  it("carregando nao mostra o vazio antes da resposta", () => {
    Object.assign(estado.respostas, {
      ocorrencias: new Promise(() => {}) as Resposta,
      ...AUXILIARES,
    });
    renderizar();
    expect(screen.queryByText("Nenhuma ocorrência")).toBeNull();
  });

  it("erro mostra a falha com a acao de tentar de novo", async () => {
    Object.assign(estado.respostas, {
      ocorrencias: { data: null, error: new Error("falhou") },
      ...AUXILIARES,
    });
    renderizar();
    expect(
      await screen.findByText("Erro ao carregar ocorrências"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /tentar novamente/i }),
    ).toBeInTheDocument();
  });

  it("vazio mostra o texto de periodo sem problema", async () => {
    Object.assign(estado.respostas, {
      ocorrencias: { data: [], error: null },
      ...AUXILIARES,
    });
    renderizar();
    expect(await screen.findByText("Nenhuma ocorrência")).toBeInTheDocument();
  });

  it("cheio mostra a ocorrencia vinda do banco", async () => {
    Object.assign(estado.respostas, {
      ocorrencias: { data: [UMA_OCORRENCIA], error: null },
      ...AUXILIARES,
    });
    renderizar();
    expect(
      await screen.findByText("Caixa amassada na coleta"),
    ).toBeInTheDocument();
  });
});
