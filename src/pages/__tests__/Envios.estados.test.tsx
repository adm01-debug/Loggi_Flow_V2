// Etapa 130 — os quatro estados da tela de Envios.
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
  // O MainLayout real traz os provedores do app; o duble traz so os que a tela usa.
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

/** As mesmas chaves do arquivo real: o dialogo le `icon` de cada tipo. */
const TIPO_CONFIG = vi.hoisted(() => ({
  danger: { icon: () => null },
  warning: { icon: () => null },
  info: { icon: () => null },
  success: { icon: () => null },
  critical: { icon: () => null },
}));

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => vi.fn(),
  // Cores dos icones de aviso da tela: o duble precisa existir como modulo.
  typeConfig: TIPO_CONFIG,
  ConfirmProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import Envios from "@/pages/Envios";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Envios />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const UMA_ENTREGA = {
  id: "e1",
  numero_entrega: "ENT-2026-0001",
  endereco_entrega: "Rua das Flores, 10",
  contato_cliente: null,
  status: "pronto_despacho",
  codigo_rastreamento: null,
  previsao_entrega: null,
  data_entrega_efetiva: null,
  tipo_frete: null,
  valor_frete: null,
  nf_remessa: null,
  nf_remessa_url: null,
  comprovante_entrega_url: null,
  observacoes: null,
  created_at: "2026-01-01T00:00:00Z",
  cliente: null,
  transportadora: null,
};

/** Tabelas auxiliares que a tela carrega junto da principal. */
const AUXILIARES = {
  clientes: { data: [], error: null },
  transportadoras: { data: [], error: null },
};

describe("Envios: os quatro estados (etapa 130)", () => {
  beforeEach(() => {
    for (const chave of Object.keys(estado.respostas)) delete estado.respostas[chave];
    (globalThis as unknown as { __limparFilaDuble?: () => void }).__limparFilaDuble?.();
  });

  it("carregando mostra o esqueleto da tela", () => {
    Object.assign(estado.respostas, {
      entregas: new Promise(() => {}) as Resposta,
      ...AUXILIARES,
    });
    const { container } = renderizar();
    expect(container.querySelector(".animate-pulse")).not.toBeNull();
  });

  it("erro mostra a falha com a ação de tentar de novo", async () => {
    Object.assign(estado.respostas, {
      entregas: { data: null, error: new Error("falhou") },
      ...AUXILIARES,
    });
    renderizar();
    expect(await screen.findByRole("button", { name: /tenta/i })).toBeInTheDocument();
  });

  it("vazio mostra o caminho para a primeira entrega", async () => {
    Object.assign(estado.respostas, {
      entregas: { data: [], error: null },
      ...AUXILIARES,
    });
    renderizar();
    expect(await screen.findByText("Nenhuma entrega")).toBeInTheDocument();
  });

  it("cheio mostra a entrega vinda do banco", async () => {
    Object.assign(estado.respostas, {
      entregas: { data: [UMA_ENTREGA], error: null },
      ...AUXILIARES,
    });
    renderizar();
    expect(await screen.findByText("ENT-2026-0001")).toBeInTheDocument();
  });
});
