import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { withQuery } from "@/test/renderWithQuery";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import { MECotacaoPanel } from "@/components/melhorenvio/MECotacaoPanel";
import { RTEOrigemSelector } from "@/components/rodonaves/RTEOrigemSelector";
import { CHAVE_ORIGENS } from "@/lib/rodonaves/origens";
import { RodonavesQuotation } from "./RodonavesQuotation";
import { SeletorCaixa } from "./SeletorCaixa";
import { SeletorOrigem } from "./SeletorOrigem";

/** E137/E138: o que quem cota vê e o que segue para a transportadora. */

const { estado, getQuotation, calcularFrete } = vi.hoisted(() => ({
  estado: {
    linhas: {},
    erroLeitura: null,
    escrita: { error: null, count: 1 },
    chamadas: [],
  } as import("@/test/supabaseCadastros").EstadoCadastros,
  getQuotation: vi.fn(),
  calcularFrete: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { criarSupabaseCadastros } = await import("@/test/supabaseCadastros");
  return { supabase: criarSupabaseCadastros(estado) };
});
vi.mock("@/components/ui/select", () => import("@/test/selectNativo"));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () => ({
    getQuotation,
    getDeadline: vi.fn(),
    calculateCubage: vi.fn(),
    quotationResult: undefined,
  }),
}));
vi.mock("@/hooks/logistics/useMelhorEnvio", () => ({
  useMelhorEnvio: () => ({
    calcularFrete: { mutate: calcularFrete, isPending: false },
    inserirCarrinho: { mutate: vi.fn(), isPending: false },
  }),
}));

const ORIGEM = {
  id: "o-1",
  nome: "Galpão SP",
  uf: "SP",
  cep: "01310100",
  cnpj: "11222333000181",
};
const CAIXA = {
  id: "c-1",
  nome: "Caixa P",
  comprimento_cm: 30,
  largura_cm: 22,
  altura_cm: 11,
  peso_kg: 2.5,
  itens_por_caixa: 10,
};

const escolher = async (opcao: RegExp) => {
  const item = await screen.findByRole("option", { name: opcao });
  const lista = item.closest("select") as HTMLSelectElement;
  fireEvent.change(lista, { target: { value: item.getAttribute("value") } });
};

const montar = (ui: React.ReactElement) => render(ui, { wrapper: withQuery() });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  estado.linhas = { origens_despacho: [ORIGEM], caixas_padrao: [CAIXA] };
  estado.erroLeitura = null;
  getQuotation.mockReset();
  calcularFrete.mockReset();
});

describe("SeletorCaixa", () => {
  it("sugere a quantidade de caixas pelos itens do pedido", async () => {
    const aplicar = vi.fn();
    montar(<SeletorCaixa onAplicar={aplicar} />);
    fireEvent.change(await screen.findByLabelText("Itens no pedido"), {
      target: { value: "25" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sugerir caixa" }));
    expect(aplicar).toHaveBeenCalledWith(CAIXA, 3);
    expect(screen.getByText("Sugestão: 3 × Caixa P")).toBeInTheDocument();
  });

  it("pede a quantidade quando o campo está vazio", async () => {
    const aplicar = vi.fn();
    montar(<SeletorCaixa onAplicar={aplicar} />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Sugerir caixa" }),
    );
    expect(aplicar).not.toHaveBeenCalled();
    expect(screen.getByText(/Informe a quantidade/)).toBeInTheDocument();
  });

  it.each([
    ["ausente", { code: "PGRST205", message: "x" }, /não foram ativadas/],
    ["com erro", { code: "XX000", message: "x" }, /Não foi possível/],
    ["vazio", null, /Nenhuma caixa padrão cadastrada/],
  ])("explica o cadastro %s", async (_nome, erro, texto) => {
    estado.linhas = {};
    estado.erroLeitura = erro;
    montar(<SeletorCaixa onAplicar={vi.fn()} />);
    expect(await screen.findByText(texto)).toBeInTheDocument();
  });
});

describe("SeletorOrigem", () => {
  it("entrega a origem escolhida", async () => {
    const escolhida = vi.fn();
    montar(<SeletorOrigem cep="" onEscolher={escolhida} />);
    await escolher(/Galpão SP/);
    expect(escolhida).toHaveBeenCalledWith(ORIGEM);
  });

  it("sem a tabela, avisa e não trava a tela", async () => {
    estado.erroLeitura = { code: "PGRST205", message: "x" };
    montar(<SeletorOrigem cep="" onEscolher={vi.fn()} />);
    expect(
      await screen.findByText(/ainda não foi ativado no banco/),
    ).toBeInTheDocument();
  });
});

describe("cotação Rodonaves", () => {
  it("usa o CNPJ da origem e as medidas e o peso da caixa", async () => {
    montar(<RodonavesQuotation />);
    await escolher(/Galpão SP/);
    fireEvent.change(
      screen.getByLabelText("Volumes", { selector: "#rodonaves-volumes" }),
      {
        target: { value: "2" },
      },
    );
    await escolher(/Caixa P/);
    expect(screen.getByLabelText("Comprimento (cm)")).toHaveValue("30");
    expect(screen.getByLabelText("Largura (cm)")).toHaveValue("22");
    expect(screen.getByLabelText("Altura (cm)")).toHaveValue("11");
    expect(screen.getByLabelText("Peso (kg)")).toHaveValue(5);

    fireEvent.change(
      screen.getByLabelText("CEP Destino", {
        selector: "#rodonaves-cep-destino",
      }),
      {
        target: { value: "74000-000" },
      },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Consultar Rodonaves/ }),
    );
    expect(getQuotation.mock.calls[0][0]).toMatchObject({
      cepOrigem: "01310100",
      cnpjRemetente: "11222333000181",
      peso: 5,
      volumes: 2,
    });
  });

  it("CEP digitado fora do cadastro segue sem CNPJ remetente", async () => {
    montar(<RodonavesQuotation />);
    await screen.findByRole("option", { name: /Galpão SP/ });
    const campo = (id: string, valor: string) =>
      fireEvent.change(document.getElementById(id) as HTMLElement, {
        target: { value: valor },
      });
    campo("rodonaves-cep-origem", "22000000");
    campo("rodonaves-cep-destino", "74000000");
    campo("rodonaves-peso", "1");
    fireEvent.click(
      screen.getByRole("button", { name: /Consultar Rodonaves/ }),
    );
    expect(getQuotation.mock.calls[0][0].cnpjRemetente).toBe("");
  });
});

describe("cotação Melhor Envio", () => {
  it("manda o CEP da origem e a caixa escolhida no volume", async () => {
    montar(
      <ConfirmProvider>
        <MECotacaoPanel />
      </ConfirmProvider>,
    );
    await escolher(/Galpão SP/);
    await escolher(/Caixa P/);
    const destino = screen.getAllByPlaceholderText("00000-000")[1];
    fireEvent.change(destino, { target: { value: "74000000" } });
    fireEvent.click(screen.getByRole("button", { name: /Calcular/ }));
    expect(calcularFrete.mock.calls[0][0]).toMatchObject({
      from: { postal_code: "01310100" },
      products: [
        { length: 30, width: 22, height: 11, weight: 2.5, quantity: 1 },
      ],
    });
  });
});

describe("cotação avançada Rodonaves", () => {
  it("usa a origem do banco e dispensa a configuração local", async () => {
    const selecionada = vi.fn();
    montar(<RTEOrigemSelector onOrigemSelecionada={selecionada} />);
    await waitFor(() => expect(selecionada).toHaveBeenLastCalledWith(ORIGEM));
    expect(
      screen.queryByRole("button", { name: /Configurar origem/ }),
    ).toBeNull();
  });

  it("sem a tabela, mantém a configuração deste computador", async () => {
    estado.erroLeitura = { code: "PGRST205", message: "x" };
    localStorage.setItem(
      CHAVE_ORIGENS,
      JSON.stringify({ "207": { cep: "02000000", cnpj: "11222333000181" } }),
    );
    const selecionada = vi.fn();
    montar(<RTEOrigemSelector onOrigemSelecionada={selecionada} />);
    expect(
      await screen.findByText(/ainda não foi ativado no banco/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Configurar origem/ }),
    ).toBeInTheDocument();
    expect(selecionada).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "207", cep: "02000000" }),
    );
  });
});
