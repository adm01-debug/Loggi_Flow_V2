import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GatewayHealthRow } from "@/hooks/rodonaves/useGatewayHealth";
import { RTEGatewayHealthPanel } from "./RTEGatewayHealthPanel";

const estado = vi.hoisted(() => ({
  linhas: [] as Array<{ checked_at: string }>,
  erro: null as { message: string } | null,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    // Igual ao banco: so o service_role executa a funcao SQL.
    rpc: () =>
      Promise.resolve({
        data: null,
        error: { message: "permission denied for function" },
      }),
    from: () => {
      let desde = "";
      const consulta = {
        select: () => consulta,
        gte: (_coluna: string, valor: string) => {
          desde = valor;
          return consulta;
        },
        order: () => consulta,
        limit: () =>
          Promise.resolve(
            estado.erro
              ? { data: null, error: estado.erro }
              : {
                  data: estado.linhas.filter((l) => l.checked_at >= desde),
                  error: null,
                },
          ),
      };
      return consulta;
    },
  },
}));
vi.mock("./RTELatencyTrendChart", () => ({ RTELatencyTrendChart: () => null }));
vi.mock("./RTEGatewaySLOPanel", () => ({ RTEGatewaySLOPanel: () => null }));
vi.mock("./RTESLOHistoryPanel", () => ({ RTESLOHistoryPanel: () => null }));

const montar = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <RTEGatewayHealthPanel />
    </QueryClientProvider>,
  );
};

const linha = (
  gateway: string,
  online: boolean,
  minutosAtras: number,
  error_message: string | null = online ? null : "timeout",
): GatewayHealthRow => ({
  id: `${gateway}-${minutosAtras}`,
  gateway,
  online,
  http_status: online ? 200 : 0,
  latency_ms: 100,
  error_message,
  checked_at: new Date(Date.now() - minutosAtras * 60_000).toISOString(),
});

describe("RTEGatewayHealthPanel: queda sustentada", () => {
  beforeEach(() => {
    estado.linhas = [];
    estado.erro = null;
  });

  it("alerta o gateway offline em todas as verificacoes das ultimas 2h", async () => {
    estado.linhas = [
      linha("tracking", false, 10, "erro recente"),
      linha("tracking", false, 30, "erro antigo"),
      // Fora da janela de 2h: nao desfaz a queda.
      linha("tracking", true, 300),
      // Uma verificacao offline so nao basta.
      linha("pickup", false, 10),
      // Voltou dentro da janela.
      linha("quotation", false, 10),
      linha("quotation", true, 30),
      // Descontinuado nao conta como queda.
      linha("dne", false, 10),
      linha("dne", false, 30),
    ];
    montar();

    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Queda sustentada detectada em 1 gateway");
    expect(alerta).toHaveTextContent("Rastreio — erro recente");
    expect(alerta).not.toHaveTextContent("erro antigo");
  });

  it("nao alerta quando ha verificacao online na janela", async () => {
    estado.linhas = [linha("tracking", true, 10), linha("tracking", false, 30)];
    montar();

    expect(await screen.findByText("Rastreio")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("mostra o erro da leitura em vez de fingir que nao ha nada", async () => {
    estado.erro = { message: "falha de leitura" };
    montar();

    expect(
      await screen.findByText(/verificar quedas sustentadas: falha de leitura/),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/carregar o histórico: falha de leitura/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Nenhuma verificação/)).not.toBeInTheDocument();
  });
});
describe("E168: transportadora sem cadastro", () => {
  // Motivo exato que `registraSemCadastro` grava na edge.
  const motivo =
    "sem cadastro: faltam RODONAVES_USERNAME e/ou RODONAVES_PASSWORD nos secrets";

  beforeEach(() => {
    estado.linhas = [];
    estado.erro = null;
  });

  it("avisa que a Rodonaves nao esta cadastrada e mostra o que falta", async () => {
    estado.linhas = [linha("config", false, 5, motivo)];
    montar();

    expect(
      await screen.findByText(/Rodonaves ainda n\S* est\S* cadastrada/i),
    ).toBeInTheDocument();
    expect(screen.getByText(motivo)).toBeInTheDocument();
  });

  it("offline sem a marca de sem cadastro nao vira aviso de cadastro", async () => {
    estado.linhas = [linha("config", false, 5, "timeout de rede")];
    montar();

    expect(await screen.findByText(/Cadastro da integra/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/Rodonaves ainda n\S* est\S* cadastrada/i),
    ).not.toBeInTheDocument();
  });

  it("credencial cadastrada (verificacao online): o aviso some", async () => {
    // A ultima linha manda: online depois de qualquer falha antiga.
    estado.linhas = [
      linha("config", false, 90, motivo),
      linha("config", true, 5),
    ];
    montar();

    expect(await screen.findByText(/Cadastro da integra/i)).toBeInTheDocument();
    expect(
      screen.queryByText(/Rodonaves ainda n\S* est\S* cadastrada/i),
    ).not.toBeInTheDocument();
  });
});
