// Etapa 130 — os quatro estados da tela de Coletas.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
  useAuthOpcional: () => ({
    user: { id: "u1" },
    profile: null,
    loading: false,
  }),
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

import Coletas from "@/pages/Coletas";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Provedores>
          <Coletas />
        </Provedores>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const UMA_COLETA = {
  id: "co1",
  numero_coleta: "COL-2026-0001",
  endereco_coleta: "Av. Paulista, 100",
  contato_coleta: null,
  tipo_coleta: null,
  fornecedor_id: null,
  transportadora_id: null,
  data_prevista_coleta: null,
  data_efetiva_coleta: null,
  data_recebimento: null,
  qtd_volumes: 1,
  qtd_recebida: null,
  responsavel_recebimento: null,
  comprovante_coleta_url: null,
  peso_estimado_kg: null,
  peso_efetivo: null,
  codigo_rastreamento: null,
  status: "solicitada",
  observacoes: null,
  is_reverse: false,
  is_urgent: false,
  custo_estimado: null,
  custo_real: null,
  created_at: "2026-01-01T00:00:00Z",
  version: 1,
  fornecedores: null,
  transportadoras: null,
};

/** Tabelas auxiliares que a tela carrega junto da principal. */
const AUXILIARES = {
  fornecedores: { data: [], error: null },
  transportadoras: { data: [], error: null },
};

describe("Coletas: os quatro estados (etapa 130)", () => {
  const antes = () => {
    for (const chave of Object.keys(estado.respostas))
      delete estado.respostas[chave];
    (
      globalThis as unknown as { __limparFilaDuble?: () => void }
    ).__limparFilaDuble?.();
  };
  beforeEach(antes);
  afterEach(() => {
    delete (HTMLElement.prototype as unknown as Record<string, unknown>)
      .offsetHeight;
    delete (HTMLElement.prototype as unknown as Record<string, unknown>)
      .clientHeight;
  });

  it("carregando mostra o indicador de espera em vez da lista", () => {
    Object.assign(estado.respostas, {
      coletas: new Promise(() => {}) as Resposta,
      ...AUXILIARES,
    });
    const { container } = renderizar();
    // Etapa 114: a espera mostra o esqueleto com a forma do cartão, nao um spinner solto.
    expect(container.querySelector(".after\\:animate-shimmer")).not.toBeNull();
    expect(container.querySelector(".animate-spin")).toBeNull();
    expect(screen.queryByText(/Nenhuma coleta/i)).toBeNull();
  });

  it("erro mostra a falha com a ação de tentar de novo", async () => {
    Object.assign(estado.respostas, {
      coletas: { data: null, error: new Error("falhou") },
      ...AUXILIARES,
    });
    renderizar();
    expect(
      await screen.findByText("Erro ao carregar coletas"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /tentar novamente/i }),
    ).toBeInTheDocument();
  });

  it("vazio mostra o caminho para a primeira coleta", async () => {
    Object.assign(estado.respostas, {
      coletas: { data: [], error: null },
      ...AUXILIARES,
    });
    renderizar();
    expect(
      await screen.findByText(/Nenhuma coleta encontrada/i),
    ).toBeInTheDocument();
  });

  it("alerta 085 aparece quando a coleta do dia ficou sem baixa", async () => {
    // O prazo e o fim do expediente do dia previsto, entao o relogio precisa
    // estar depois das 18h para o alerta existir.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-12-12T19:00:00"));
    Object.assign(estado.respostas, {
      coletas: {
        data: [{ ...UMA_COLETA, data_prevista_coleta: "2026-12-12T10:00:00" }],
        error: null,
      },
      ...AUXILIARES,
    });
    renderizar();
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      value: 800,
      configurable: true,
    });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", {
      value: 800,
      configurable: true,
    });
    const alerta = await screen.findByTestId("alerta-coletas-nao-realizadas");
    expect(alerta).toHaveTextContent(/COL-2026-0001/);
    // Etapa 085 item 2: o alerta oferece o aviso por WhatsApp a transportadora.
    expect(
      screen.getByRole("button", { name: /avisar transportadora/i }),
    ).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("cheio mostra a coleta vinda do banco", async () => {
    Object.assign(estado.respostas, {
      coletas: { data: [UMA_COLETA], error: null },
      ...AUXILIARES,
    });
    renderizar();
    /**
     * A lista e virtualizada: sem altura visivel (zero no jsdom) nenhum cartao
     * monta. A altura e fixada antes da lista existir, entao o virtualizador ja
     * nasce com uma area de rolagem de 800 px.
     */
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      value: 800,
      configurable: true,
    });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", {
      value: 800,
      configurable: true,
    });
    expect(await screen.findByText("COL-2026-0001")).toBeInTheDocument();
  });

  it("E010: cartão quebra as etiquetas e não corta código, endereço e volumes", async () => {
    const endereco =
      "Rua Professor Doutor Antonio de Almeida Prado, 1234 - Sao Paulo";
    Object.assign(estado.respostas, {
      coletas: {
        data: [
          {
            ...UMA_COLETA,
            endereco_coleta: endereco,
            is_urgent: true,
            is_reverse: true,
          },
        ],
        error: null,
      },
      ...AUXILIARES,
    });
    renderizar();
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      value: 800,
      configurable: true,
    });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", {
      value: 800,
      configurable: true,
    });
    const codigo = await screen.findByText("COL-2026-0001");
    // O código fica numa linha só e não encolhe.
    expect(codigo).toHaveClass("whitespace-nowrap", "shrink-0");
    // A linha de etiquetas quebra em vez de vazar do cartão no celular.
    const linha = codigo.parentElement as HTMLElement;
    expect(linha).toHaveClass("flex-wrap");
    expect(linha).toHaveTextContent("URGENTE");
    expect(linha.parentElement).toHaveClass("min-w-0", "flex-1");
    // O endereço usa o espaço livre (sem teto de 150 px) e mostra o texto inteiro no title.
    const textoEndereco = screen.getByTitle(endereco);
    expect(textoEndereco).toHaveClass("min-w-0", "flex-1", "truncate");
    expect(textoEndereco.className).not.toContain("max-w-[150px]");
    // Volumes não quebram e a caixa dá ao endereço a coluna elástica.
    const volumes = screen.getByText(/1 VOLUMES/);
    expect(volumes).toHaveClass("whitespace-nowrap");
    expect(textoEndereco.closest(".grid")).toHaveClass(
      "sm:grid-cols-[minmax(0,1fr)_auto_auto]",
    );
  });
});
