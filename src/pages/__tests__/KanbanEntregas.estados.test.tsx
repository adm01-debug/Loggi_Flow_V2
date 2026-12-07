// Etapa 130 — os quatro estados da tela de KanbanEntregas.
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

import KanbanEntregas from "@/pages/KanbanEntregas";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <KanbanEntregas />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const UMA_ENTREGA = {
  id: "e1",
  numero_entrega: "ENT-2026-0007",
  status: "pronto_despacho",
  endereco_entrega: "Rua das Palmeiras, 55",
  previsao_entrega: null,
  valor_frete: null,
  nf_remessa: null,
  version: 1,
  created_at: "2026-01-01T00:00:00Z",
  comprovante_entrega_url: null,
  cliente: null,
  transportadora: null,
};

/** Tabelas auxiliares lidas depois da principal. */
const AUXILIARES = {};

describe("KanbanEntregas: os quatro estados (etapa 130)", () => {
  const antes = () => {
    for (const chave of Object.keys(estado.respostas)) delete estado.respostas[chave];
    (globalThis as unknown as { __limparFilaDuble?: () => void }).__limparFilaDuble?.();
  };
  beforeEach(antes);

  it("carregando mostra o indicador de espera em vez do quadro", () => {
    Object.assign(estado.respostas, {
      entregas: new Promise(() => {}) as Resposta,
      ...AUXILIARES,
    });
    const { container } = renderizar();
    expect(container.querySelector(".animate-spin")).not.toBeNull();
    expect(screen.queryByText("Vazio")).toBeNull();
  });

  it("erro mostra a falha com a ação de tentar de novo", async () => {
    Object.assign(estado.respostas, {
      entregas: { data: null, error: new Error("falhou") },
      ...AUXILIARES,
    });
    renderizar();
    expect(await screen.findByRole("button", { name: /tentar novamente/i })).toBeInTheDocument();
  });

  it("vazio mostra as colunas sem cartão", async () => {
    Object.assign(estado.respostas, {
      entregas: { data: [], error: null },
      ...AUXILIARES,
    });
    renderizar();
    expect((await screen.findAllByText("Vazio")).length).toBeGreaterThan(0);
    expect(screen.queryByText("ENT-2026-0007")).toBeNull();
  });

  it("cheio mostra o cartão da entrega", async () => {
    Object.assign(estado.respostas, {
      entregas: { data: [UMA_ENTREGA], error: null },
      ...AUXILIARES,
    });
    renderizar();
    expect(await screen.findByText("ENT-2026-0007")).toBeInTheDocument();
  });
});
