import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RTECoberturaDadosPanel } from "./RTECoberturaDadosPanel";

const estado = vi.hoisted(() => ({
  linhas: [] as unknown[],
  erro: null as { message: string } | null,
}));

const resultado = () => Promise.resolve({ data: estado.linhas, error: estado.erro });
const comLimite = () => resultado();
const comOrdem = () => ({ limit: comLimite });
const segundoFiltro = () => ({ order: comOrdem });
const primeiroFiltro = () => ({ is: segundoFiltro });
const selecao = () => ({ is: primeiroFiltro });

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: selecao }) },
}));

const montar = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <RTECoberturaDadosPanel />
    </QueryClientProvider>,
  );
};

const linha = (parcial: Record<string, unknown> = {}) => ({
  protocolo: "P-1",
  transportadoras: { nome: "Rodonaves" },
  entregas: {
    chave_nfe: "35200112345678901234550010000000011000000010",
    comprovante_entrega_url: "https://storage/comprovante.jpg",
    valor_frete: 150.5,
  },
  ...parcial,
});

describe("RTECoberturaDadosPanel (etapa 195)", () => {
  beforeEach(() => {
    estado.linhas = [];
    estado.erro = null;
  });

  it("mostra que nao ha o que medir quando nao existe envio", async () => {
    montar();
    expect(await screen.findByText(/Nenhum envio registrado/)).toBeInTheDocument();
  });

  it("mostra o percentual por indicador e a transportadora", async () => {
    estado.linhas = [linha(), linha({ protocolo: null })];
    montar();
    expect(await screen.findByText("Rodonaves")).toBeInTheDocument();
    expect(screen.getAllByText("50%").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/meta 95%/).length).toBeGreaterThan(0);
    expect(screen.getByText(/2 envios/)).toBeInTheDocument();
  });

  it("avisa quando a medicao falha em vez de mostrar zero", async () => {
    estado.erro = { message: "permission denied" };
    montar();
    expect(await screen.findByText(/permission denied/)).toBeInTheDocument();
  });
});
