// E031 — sem entregas no periodo, o titulo e o campo Periodo continuam na tela.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { differenceInDays } from "date-fns";
import { Provedores } from "@/test/estadosDeTela.mock";

const estado = vi.hoisted(() => ({
  linhas: [] as unknown[],
  inicios: [] as string[],
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = {
    select: () => consulta,
    is: () => consulta,
    gte: (_coluna: string, inicio: string) => {
      estado.inicios.push(inicio);
      return consulta;
    },
    order: () => consulta,
    limit: () => Promise.resolve({ data: estado.linhas, error: null }),
  };
  return { supabase: { from: () => consulta } };
});

import RelatorioPDF from "@/pages/RelatorioPDF";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Provedores>
          <RelatorioPDF />
        </Provedores>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const diasAtras = (iso: string) => differenceInDays(new Date(), new Date(iso));

beforeEach(() => {
  estado.linhas = [];
  estado.inicios = [];
});

describe("RelatorioPDF sem entregas no periodo", () => {
  it("mantem titulo, periodo e Gerar PDF desabilitado acima do aviso", async () => {
    renderizar();

    const aviso = await screen.findByText("Nenhuma entrega no período");
    expect(
      screen.getByRole("heading", { level: 1, name: "Relatórios PDF" }),
    ).toBeTruthy();
    const periodo = screen.getByText("Período");
    expect(
      periodo.compareDocumentPosition(aviso) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Gerar PDF" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.queryByText("Tentar novamente")).toBeNull();
  });

  it("troca para 90 dias na propria tela e tira o botao", async () => {
    renderizar();

    fireEvent.click(
      await screen.findByRole("button", { name: "Ver últimos 90 dias" }),
    );

    await screen.findByText("Nenhuma entrega no período");
    expect(screen.getByText("Últimos 90 dias")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Ver últimos 90 dias" }),
    ).toBeNull();
    expect(estado.inicios.map(diasAtras)).toEqual([30, 90]);
  });

  it("nao mostra o aviso quando ha entregas", async () => {
    estado.linhas = [{ id: "e1", status: "entregue", valor_frete: 10 }];
    renderizar();

    await screen.findByText("Gerar Relatório");
    expect(screen.queryByText("Nenhuma entrega no período")).toBeNull();
  });
});
