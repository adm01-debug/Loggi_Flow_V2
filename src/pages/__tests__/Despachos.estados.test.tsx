// Etapa 130 — os quatro estados da tela de Despachos.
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
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false }),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { dubleDoSupabase } = await import("@/test/estadosDeTela.mock");
  return {
    supabase: dubleDoSupabase(
      (estado as { respostas: Record<string, Resposta | Resposta[]> }).respostas,
    ),
  };
});

/** As mesmas chaves do arquivo real: o dialogo de confirmacao le `icon` de cada tipo. */
const TIPO_CONFIG = vi.hoisted(() => ({
  danger: { icon: () => null },
  warning: { icon: () => null },
  info: { icon: () => null },
  success: { icon: () => null },
  critical: { icon: () => null },
}));

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => vi.fn(),
  typeConfig: TIPO_CONFIG,
  ConfirmProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import Despachos from "@/pages/Despachos";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Despachos />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const UMA_ENTREGA = {
  id: "e1",
  numero_entrega: "ENT-2026-0001",
  status: "pronto_despacho",
  nf_remessa: null,
  box_alocado: null,
  tags: [],
  version: 1,
  link_rastreamento: null,
  endereco_entrega: null,
  created_at: new Date("2026-01-02T10:00:00Z").toISOString(),
  cliente: { razao_social: "Cliente Alfa LTDA", nome_fantasia: "Alfa" },
  transportadora: null,
};

describe("Despachos: os quatro estados (etapa 130)", () => {
  beforeEach(() => {
    for (const chave of Object.keys(estado.respostas)) delete estado.respostas[chave];
    (globalThis as unknown as { __limparFilaDuble?: () => void }).__limparFilaDuble?.();
  });

  it("carregando nao mostra o vazio antes da resposta", () => {
    Object.assign(estado.respostas, { entregas: new Promise(() => {}) as Resposta });
    renderizar();
    expect(screen.queryByText("Nenhum despacho aguardando")).toBeNull();
  });

  it("erro mostra a falha com a acao de tentar de novo", async () => {
    Object.assign(estado.respostas, { entregas: { data: null, error: new Error("falhou") } });
    renderizar();
    expect(await screen.findByText("Erro ao carregar despachos")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /tentar novamente/i })).toBeInTheDocument();
  });

  it("vazio explica o caminho em vez de mostrar colunas vazias", async () => {
    Object.assign(estado.respostas, { entregas: { data: [], error: null } });
    renderizar();
    expect(await screen.findByText("Nenhum despacho aguardando")).toBeInTheDocument();
  });

  it("cheio mostra a entrega vinda do banco", async () => {
    Object.assign(estado.respostas, { entregas: { data: [UMA_ENTREGA], error: null } });
    renderizar();
    expect(await screen.findByText("Alfa")).toBeInTheDocument();
  });
});