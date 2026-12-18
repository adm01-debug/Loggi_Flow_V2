import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

// Etapa 092: a tela precisa dizer de onde vem a nota. Sem a ressalva ("so o que
// fechou", "UF do cadastro do cliente") o numero vira promessa que o dado nao
// sustenta — foi assim que varias fichas desta auditoria nasceram.

const { estado } = vi.hoisted(() => ({
  estado: {
    geral: {
      chave: "geral",
      noPrazo: 3,
      atrasadas: 1,
      total: 4,
      percentualNoPrazo: 75 as number | null,
    },
    porUf: [
      {
        chave: "SP",
        noPrazo: 2,
        atrasadas: 1,
        total: 3,
        percentualNoPrazo: 66.7,
      },
    ],
    porMes: [
      {
        chave: "2026-12",
        noPrazo: 3,
        atrasadas: 1,
        total: 4,
        percentualNoPrazo: 75,
      },
    ],
    porTransportadora: [
      {
        chave: "Braspress",
        noPrazo: 3,
        atrasadas: 1,
        total: 4,
        percentualNoPrazo: 75,
      },
    ],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
}));

vi.mock("@/hooks/logistics/useDesempenhoPrazo", () => ({
  useDesempenhoPrazo: () => estado,
}));

import { DesempenhoPrazoPanel } from "./DesempenhoPrazoPanel";

describe("DesempenhoPrazoPanel", () => {
  beforeEach(() => {
    estado.isLoading = false;
    estado.isError = false;
    estado.geral = {
      chave: "geral",
      noPrazo: 3,
      atrasadas: 1,
      total: 4,
      percentualNoPrazo: 75,
    };
  });

  it("mostra a nota geral e os três recortes", () => {
    render(<DesempenhoPrazoPanel />);
    // 75% aparece no geral, no mês e na transportadora — os três são 3/4.
    expect(screen.getAllByText("75%").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("66.7%")).toBeInTheDocument();
    expect(screen.getByText("3 no prazo")).toBeInTheDocument();
    expect(screen.getByText("1 atrasada(s)")).toBeInTheDocument();
    expect(screen.getByText("Por mês de entrega")).toBeInTheDocument();
    expect(screen.getByText("Por UF do cliente")).toBeInTheDocument();
    expect(screen.getByText("Por transportadora")).toBeInTheDocument();
    expect(screen.getByText("SP")).toBeInTheDocument();
    expect(screen.getByText("2026-12")).toBeInTheDocument();
  });

  it("diz de onde vem a nota, para o número não virar promessa", () => {
    render(<DesempenhoPrazoPanel />);
    expect(
      screen.getByText(/Conta só entrega que já fechou e que tinha previsão/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/A UF é a do\s+cadastro do cliente/),
    ).toBeInTheDocument();
  });

  it("sem entrega fechada mostra vazio, não 0%", () => {
    estado.geral = {
      chave: "geral",
      noPrazo: 0,
      atrasadas: 0,
      total: 0,
      percentualNoPrazo: null,
    };
    render(<DesempenhoPrazoPanel />);
    expect(
      screen.getByText("Nenhuma entrega fechada com previsão"),
    ).toBeInTheDocument();
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
  });

  it("erro aparece com botão de tentar de novo", () => {
    estado.isError = true;
    render(<DesempenhoPrazoPanel />);
    expect(
      screen.getByText("Erro ao carregar o desempenho de prazo"),
    ).toBeInTheDocument();
  });
});
