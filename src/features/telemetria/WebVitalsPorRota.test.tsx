import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { limparWebVitals, registrarWebVital } from "@/lib/webVitalsMonitor";

const from = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (...args: unknown[]) => from(...args) },
}));

import { WebVitalsPorRota } from "./WebVitalsPorRota";

function resposta(data: unknown[], error: { message: string } | null = null) {
  const builder: Record<string, unknown> = {};
  ["select", "in", "gte", "order", "limit"].forEach((metodo) => {
    builder[metodo] = vi.fn(() => builder);
  });
  builder.then = (resolve: (valor: { data: unknown[]; error: unknown }) => unknown) =>
    Promise.resolve({ data, error }).then(resolve);
  return builder;
}

function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <WebVitalsPorRota />
    </QueryClientProvider>,
  );
}

describe("WebVitalsPorRota", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    limparWebVitals();
  });

  it("mostra estado vazio quando nao ha medicao nem historico", async () => {
    from.mockReturnValue(resposta([]));
    renderizar();
    expect(await screen.findByText(/Nenhuma metrica medida ainda nesta sessao/i)).toBeTruthy();
    expect(await screen.findByText(/o app esta dentro do bom/i)).toBeTruthy();
  });

  it("lista as metricas da sessao agrupadas por rota", async () => {
    from.mockReturnValue(resposta([]));
    registrarWebVital({ metric: "LCP", value: 5200, rota: "/contratos", quando: 1 });
    registrarWebVital({ metric: "INP", value: 90, rota: "/contratos", quando: 2 });
    renderizar();

    expect(await screen.findByText("/contratos")).toBeTruthy();
    expect(screen.getByText("5,2 s")).toBeTruthy();
    expect(screen.getByText(/1 rota\(s\) acima do bom/i)).toBeTruthy();
  });

  it("deriva a rota do url gravado no telemetry_logs", async () => {
    from.mockReturnValue(
      resposta([
        {
          category: "performance_lcp",
          metadata: { value: 6100 },
          url: "https://loggi.gift.app.br/despachos?aba=2",
          created_at: "2026-12-20T10:00:00.000Z",
        },
      ]),
    );
    renderizar();

    const historico = await screen.findByText("Historico do banco");
    expect(historico).toBeTruthy();
    expect(await screen.findByText("/despachos")).toBeTruthy();
  });

  it("mostra o erro com opcao de tentar de novo", async () => {
    from.mockReturnValue(resposta([], { message: "sem permissao" }));
    renderizar();
    expect(await screen.findByText(/Nao foi possivel carregar as metricas: sem permissao/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Tentar de novo/i })).toBeTruthy();
  });
});
