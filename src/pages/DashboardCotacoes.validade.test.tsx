import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DashboardCotacoes from "./DashboardCotacoes";

/**
 * `expires_at` é NOT NULL (padrão de 24h no banco): sem validade da
 * transportadora, a coluna "Expira em" não pode exibir esse padrão como prazo.
 */

const cotacoes = vi.hoisted(() => {
  const base = {
    canal: "api",
    status: "respondido",
    origem_estado: "SP",
    destino_estado: "RJ",
    valor_cotado: 80,
    prazo_dias: 3,
    expires_at: "2099-01-01T00:00:00Z",
    normalization_data: {},
  };
  return [
    { ...base, id: "c-1", transportadora: { nome_fantasia: "Com validade" } },
    {
      ...base,
      id: "c-2",
      transportadora: { nome_fantasia: "Sem validade" },
      normalization_data: { validade_informada: false },
    },
  ];
});

vi.mock("@/hooks/logistics/useCotacoesMulticanal", () => ({
  useCotacoesMulticanal: () => ({
    cotacoes,
    ativas: cotacoes,
    pendentes: [],
    respondidas: cotacoes,
    expiradas: [],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    updateCotacao: { mutate: vi.fn() },
    selectCotacao: { mutate: vi.fn() },
  }),
}));
vi.mock("@/components/freight/ResponseConsole", () => ({
  ResponseConsole: () => null,
}));
vi.mock("./dashboard-cotacoes/TrechoComparativo", () => ({
  TrechoComparativo: () => null,
}));

describe("DashboardCotacoes - validade da cotação", () => {
  it("mostra 'Não informada' em vez do padrão de 24h do banco", () => {
    render(
      <MemoryRouter>
        <DashboardCotacoes />
      </MemoryRouter>,
    );
    const linha = (nome: string) => screen.getByText(nome).closest("tr");
    expect(linha("Sem validade")).toHaveTextContent("Não informada");
    expect(linha("Sem validade")).not.toHaveTextContent(/\dh \d/);
    expect(linha("Com validade")).toHaveTextContent(/\dh \d/);
  });
});
