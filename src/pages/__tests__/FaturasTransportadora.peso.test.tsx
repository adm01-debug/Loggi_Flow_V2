// Conferencia de peso da fatura: a tela compara o peso cobrado pela
// transportadora com o peso conhecido da entrega.
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, unknown>,
  gravados: [] as { tabela: string; operacao: string; corpo: unknown }[],
  planilha: [] as Record<string, unknown>[],
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (tabela: string) => {
    const filtros: [string, unknown][] = [];
    // Listas respeitam o .eq(), como o banco faria.
    const dados = () => {
      const resposta = estado.respostas[tabela] ?? null;
      if (!Array.isArray(resposta)) return resposta;
      return resposta.filter((linha: Record<string, unknown>) =>
        filtros.every(([col, v]) => !(col in linha) || linha[col] === v),
      );
    };
    const proxy: unknown = new Proxy(
      {},
      {
        get(_alvo, chave) {
          if (chave === "then")
            return (ok: (v: unknown) => unknown) =>
              Promise.resolve({ data: dados(), error: null, count: 1 }).then(
                ok,
              );
          return (corpo: unknown, valor?: unknown) => {
            if (chave === "eq") filtros.push([corpo as string, valor]);
            if (chave === "insert" || chave === "upsert")
              estado.gravados.push({
                tabela,
                operacao: String(chave),
                corpo,
              });
            return proxy;
          };
        },
      },
    );
    return proxy;
  };
  return { supabase: { from } };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: true }),
}));

vi.mock("@/lib/conciliacaoImport", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  readSheetRows: () => Promise.resolve(estado.planilha),
}));

import FaturasTransportadora from "@/pages/FaturasTransportadora";

const item = (peso: {
  cobrado: number;
  real: number | null;
  cubado: number | null;
}) => ({
  id: "i1",
  numero_cte: "123456",
  chave_cte: null,
  chave_nfe: null,
  valor_cobrado: 100,
  valor_cotado: 100,
  peso_cobrado_kg: peso.cobrado,
  status: "pendente",
  motivo_divergencia: null,
  entrega_id: "e1",
  entregas: {
    valor_frete: 100,
    numero_entrega: "ENT-1",
    peso_kg: peso.real,
    peso_cubado_kg: peso.cubado,
  },
});

const fatura = (itens: unknown[]) => [
  {
    id: "f1",
    transportadora_id: "t1",
    numero: "FAT-1",
    serie: null,
    emissao: null,
    vencimento: null,
    valor_total: 100,
    boleto_url: null,
    linha_digitavel: null,
    status: "recebida",
    observacoes: null,
    transportadoras: { nome_fantasia: "Braspress", razao_social: "Braspress" },
    itens_fatura: itens,
  },
];

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <FaturasTransportadora />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function abrirFatura() {
  fireEvent.click(
    await screen.findByRole("button", { name: "Abrir fatura FAT-1" }),
  );
  return within(await screen.findByRole("dialog"));
}

async function importar(container: HTMLElement) {
  const dialogo = await abrirFatura();
  fireEvent.click(dialogo.getByRole("button", { name: /importar ct-es/i }));
  const input = container.querySelector('input[type="file"]');
  fireEvent.change(input as HTMLInputElement, {
    target: { files: [new File([""], "ctes.csv")] },
  });
  fireEvent.click(
    await screen.findByRole("button", { name: "Importar 1 CT-e(s)" }),
  );
  await waitFor(() => expect(estado.gravados).toHaveLength(1));
}

describe("FaturasTransportadora: conferencia de peso", () => {
  beforeEach(() => {
    estado.respostas = {};
    estado.gravados.length = 0;
    estado.planilha = [];
  });

  it("sinaliza o peso cobrado a mais e grava o motivo na conferencia", async () => {
    estado.respostas.faturas_transportadora = fatura([
      item({ cobrado: 20, real: 9, cubado: 12.5 }),
    ]);
    renderizar();
    const dialogo = await abrirFatura();

    expect(dialogo.getByText("20 kg")).toBeInTheDocument();
    expect(dialogo.getByText("12,5 kg")).toBeInTheDocument();
    expect(dialogo.getByText("1 com peso a mais")).toBeInTheDocument();
    expect(
      dialogo.getByText("divergente · peso cobrado acima do conhecido"),
    ).toBeInTheDocument();

    fireEvent.click(
      dialogo.getByRole("button", { name: /aplicar conferencia/i }),
    );
    await waitFor(() => expect(estado.gravados).toHaveLength(1));
    expect(estado.gravados[0].corpo).toEqual([
      expect.objectContaining({
        status: "divergente",
        motivo_divergencia: "peso cobrado acima do conhecido",
      }),
    ]);
  });

  it("nao compara quando a entrega nao tem peso", async () => {
    estado.respostas.faturas_transportadora = fatura([
      item({ cobrado: 20, real: null, cubado: null }),
    ]);
    renderizar();
    const dialogo = await abrirFatura();

    expect(dialogo.getByText("0 com peso a mais")).toBeInTheDocument();
    expect(dialogo.getByText("conciliado")).toBeInTheDocument();
  });

  it("vincula a entrega mesmo quando a planilha ja traz o cotado", async () => {
    estado.respostas.faturas_transportadora = fatura([]);
    estado.respostas.entregas = { id: "e9", valor_frete: 80 };
    estado.planilha = [
      {
        "Chave NF-e": "3526",
        "Valor cobrado": 100,
        "Valor cotado": 100,
        "Peso cobrado (kg)": 20,
      },
    ];
    const { container } = renderizar();
    await importar(container);

    expect(estado.gravados[0].corpo).toEqual([
      expect.objectContaining({
        entrega_id: "e9",
        valor_cotado: 100,
        peso_cobrado_kg: 20,
      }),
    ]);
  });

  it.each([
    ["t2", null],
    ["t1", "e1"],
  ])(
    "so casa o numero do CT-e na transportadora da fatura (envio de %s)",
    async (transportadora, entregaId) => {
      estado.respostas.faturas_transportadora = fatura([]);
      estado.respostas.envios_transportadora = [
        {
          entrega_id: "e1",
          numero_cte: "123456",
          transportadora_id: transportadora,
        },
      ];
      estado.respostas.entregas = { id: "e1", valor_frete: 80 };
      estado.planilha = [
        { "CT-e": "123456", "Valor cobrado": 100, "Valor cotado": 100 },
      ];
      const { container } = renderizar();
      await importar(container);

      expect(estado.gravados[0].corpo).toEqual([
        expect.objectContaining({ entrega_id: entregaId }),
      ]);
    },
  );

  it("leva o peso para o texto da contestacao", async () => {
    estado.respostas.faturas_transportadora = fatura([
      item({ cobrado: 20, real: 12.5, cubado: null }),
    ]);
    renderizar();
    const dialogo = await abrirFatura();
    // O ultimo "Contestar" e o do rodape; o outro e o da linha do CT-e.
    const botoes = dialogo.getAllByRole("button", { name: /^contestar$/i });
    fireEvent.click(botoes[botoes.length - 1]);

    const mensagem = await screen.findByLabelText("Mensagem");
    expect((mensagem as HTMLTextAreaElement).value).toContain(
      "peso cobrado 20 kg | peso conhecido 12,5 kg",
    );
  });
});
