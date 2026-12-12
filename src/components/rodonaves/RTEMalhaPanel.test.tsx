import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { RTEMalhaPanel } from "./RTEMalhaPanel";

const estado = vi.hoisted(() => ({
  faixas: [] as { cep_inicial: string; atendido: boolean; consultado_em: string | null }[],
  erro: null as { message: string } | null,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        limit: () => Promise.resolve({ data: estado.faixas, error: estado.erro }),
      }),
    }),
  },
}));

vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () => ({
    checkCoverageAsync: vi.fn(),
    isLoadingCoverage: false,
  }),
}));

const montar = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <RTEMalhaPanel />
    </QueryClientProvider>,
  );
};

describe("RTEMalhaPanel (etapa 093)", () => {
  beforeEach(() => {
    estado.faixas = [];
    estado.erro = null;
  });

  it("avisa quando nenhuma faixa foi conferida", async () => {
    montar();
    expect(
      await screen.findByText(/Nenhuma faixa conferida ainda/),
    ).toBeInTheDocument();
  });

  it("mostra UFs atendidas e nao atendidas da malha", async () => {
    estado.faixas = [
      { cep_inicial: "01000000", atendido: true, consultado_em: new Date().toISOString() },
      { cep_inicial: "78000000", atendido: false, consultado_em: new Date().toISOString() },
    ];
    montar();

    expect(await screen.findByText("Atende:")).toBeInTheDocument();
    expect(screen.getByText("SP")).toBeInTheDocument();
    expect(screen.getByText("MT")).toBeInTheDocument();
    expect(screen.queryByText(/Revisao mensal pendente/)).not.toBeInTheDocument();
  });

  it("pede revisao das faixas conferidas ha mais de 30 dias", async () => {
    estado.faixas = [
      { cep_inicial: "01000000", atendido: true, consultado_em: "2026-01-01T00:00:00.000Z" },
    ];
    montar();

    expect(
      await screen.findByText(/Revisao mensal pendente/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Reconsultar 1/ })).toBeInTheDocument();
  });
});
