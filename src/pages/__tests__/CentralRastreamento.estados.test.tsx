// Etapa 130 — os quatro estados da tela de CentralRastreamento.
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
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false }),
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

/** O que cada caso entrega ao hook que junta entregas e coletas. */
const estadoAcompanhamento = vi.hoisted(() => ({
  base: {
    shipments: [] as unknown[],
    // Totais por status usados nos cartoes do topo da tela.
    summary: {
      total: 0,
      emTransito: 0,
      entregues: 0,
      atrasadas: 0,
      pendentes: 0,
    },
    isLoading: false,
    isError: false,
    semDados: false,
    filter: "all",
    setFilter: () => {},
    searchTerm: "",
    setSearchTerm: () => {},
    refetch: () => {},
  },
}));

vi.mock("@/hooks/logistics/useUnifiedTracking", () => ({
  useUnifiedTracking: () => estadoAcompanhamento.base,
}));

vi.mock("@/hooks/logistics/useDelayPrediction", () => ({
  useDelayPrediction: () => ({
    isLoading: false,
    analyzeDelays: vi.fn(),
    summary: undefined,
  }),
}));

import CentralRastreamento from "@/pages/CentralRastreamento";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Provedores>
          <CentralRastreamento />
        </Provedores>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const OBSOLETO = () => ({
  base: {
    shipments: [] as unknown[],
    summary: null,
    isLoading: false,
    isError: false,
    filter: "all",
    setFilter: () => {},
    searchTerm: "",
    setSearchTerm: () => {},
    refetch: () => {},
  },
});

const UMA_REMESSA = { id: "r1", numero: "ENT-2026-0031", tipo: "entrega" };

describe("CentralRastreamento: os quatro estados (etapa 130)", () => {
  beforeEach(() => {
    estadoAcompanhamento.base = {
      ...estadoAcompanhamento.base,
      shipments: [],
      isLoading: false,
      isError: false,
      semDados: false,
    };
  });

  it("carregando mostra o indicador de espera em vez da tabela", () => {
    estadoAcompanhamento.base.isLoading = true;
    const { container } = renderizar();
    expect(container.querySelector(".animate-spin")).not.toBeNull();
    expect(screen.queryByText("Nenhuma remessa encontrada")).toBeNull();
  });

  it("erro mostra a falha com a ação de tentar de novo", async () => {
    estadoAcompanhamento.base.isError = true;
    estadoAcompanhamento.base.semDados = true;
    renderizar();
    expect(
      await screen.findByText("Erro ao carregar rastreamento"),
    ).toBeInTheDocument();
  });

  it("lista parcial de uma consulta que falhou vira erro, não total", async () => {
    estadoAcompanhamento.base.shipments = [UMA_REMESSA];
    estadoAcompanhamento.base.isError = true;
    estadoAcompanhamento.base.semDados = true;
    renderizar();
    expect(
      await screen.findByText("Erro ao carregar rastreamento"),
    ).toBeInTheDocument();
    expect(screen.queryByText("ENT-2026-0031")).toBeNull();
  });

  it("recarga que falha não troca a tela, mesmo com a busca sem resultado", async () => {
    estadoAcompanhamento.base.isError = true;
    renderizar();
    expect(
      await screen.findByText("Nenhuma remessa encontrada"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Erro ao carregar rastreamento")).toBeNull();
  });

  it("vazio mostra o caminho para rastrear", async () => {
    renderizar();
    expect(
      await screen.findByText("Nenhuma remessa encontrada"),
    ).toBeInTheDocument();
  });

  it("cheio mostra a remessa vinda do banco", async () => {
    estadoAcompanhamento.base.shipments = [UMA_REMESSA];
    renderizar();
    expect(await screen.findByText("ENT-2026-0031")).toBeInTheDocument();
  });
});
