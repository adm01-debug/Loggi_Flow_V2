import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { RTEPrazoRealPanel } from "./RTEPrazoRealPanel";

const estado = vi.hoisted(() => ({
  entregas: [] as Record<string, unknown>[],
  transportadoraId: "t-1" as string | null,
}));

const entregasLimit = () =>
  Promise.resolve({ data: estado.entregas, error: null });

const selectEntregas = () => ({
  select: () => ({
    eq: () => ({
      in: () => ({
        is: () => ({ not: limitComEntregas }),
      }),
    }),
  }),
});

const limitComEntregas = () => ({ limit: entregasLimit });

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela === "transportadoras_publicas") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: estado.transportadoraId
                    ? { id: estado.transportadoraId }
                    : null,
                  error: null,
                }),
            }),
          }),
        };
      }
      return selectEntregas();
    },
  },
}));

const montar = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <RTEPrazoRealPanel />
    </QueryClientProvider>,
  );
};

const entrega = (uf: string, despacho: string, efetiva: string, previsao: string) => ({
  endereco_entrega: `Rua A, 10 - Centro, Cidade - ${uf}`,
  data_despacho: despacho,
  data_entrega_efetiva: efetiva,
  previsao_entrega: previsao,
});

describe("RTEPrazoRealPanel (etapa 094)", () => {
  beforeEach(() => {
    estado.entregas = [];
    estado.transportadoraId = "t-1";
  });

  it("avisa quando nao ha amostra suficiente", async () => {
    montar();
    expect(
      await screen.findByText(/Ainda nao ha amostra suficiente/),
    ).toBeInTheDocument();
  });

  it("mostra media real e atraso por UF", async () => {
    estado.entregas = [
      entrega("SP", "2026-12-01", "2026-12-04", "2026-12-03"),
      entrega("SP", "2026-12-01", "2026-12-03", "2026-12-03"),
      entrega("SP", "2026-12-01", "2026-12-05", "2026-12-03"),
    ];
    montar();

    expect(await screen.findByText("SP")).toBeInTheDocument();
    expect(screen.getByText(/media 3 d/)).toBeInTheDocument();
    expect(screen.getByText(/\+1 d de atraso/)).toBeInTheDocument();
  });

  it("nao quebra quando a Rodonaves nao esta cadastrada", async () => {
    estado.transportadoraId = null;
    montar();
    expect(
      await screen.findByText(/Ainda nao ha amostra suficiente/),
    ).toBeInTheDocument();
  });
});
