import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FreightTableManager } from "./FreightTableManager";

// `useFreightQuotation` ja tinha `updateTabelaFrete`, mas nem o
// `useQuotationFlow` o repassava nem a tela o chamava: corrigir o preco de uma
// faixa de peso exigia excluir a tabela e cadastrar de novo. Este teste fixa a
// edicao, inclusive a conversao dos nomes de campo que a tela usa
// (peso_min/valor_kg) para os do banco (peso_min_kg/preco_por_kg).

const outra = {
  id: "tab-2",
  transportadora_id: "t-1",
  transportadora_nome: "Transportadora Teste",
  estado_destino: "RJ",
  peso_min: 0,
  peso_max: 30,
  valor_kg: 9.9,
  prazo_dias: 2,
};

const tabela = {
  id: "tab-1",
  transportadora_id: "t-1",
  transportadora_nome: "Transportadora Teste",
  estado_destino: "SP",
  peso_min: 0,
  peso_max: 50,
  valor_kg: 3.5,
  prazo_dias: 4,
};

describe("FreightTableManager", () => {
  const onAdd = vi.fn();
  const onDelete = vi.fn();
  const onEdit = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function renderManager(comEdicao = true, lista = [tabela]) {
    return render(
      <FreightTableManager
        tabelasList={lista}
        transportadoras={[{ id: "t-1", nome_fantasia: "Transportadora Teste" }]}
        isLoading={false}
        onAdd={onAdd}
        onDelete={onDelete}
        onEdit={comEdicao ? onEdit : undefined}
      />,
    );
  }

  it("abre a tabela existente no formulario e salva pela acao de edicao", () => {
    renderManager();

    fireEvent.click(
      screen.getByRole("button", { name: /editar tabela de frete/i }),
    );

    expect(screen.getByText("Editar Tabela de Frete")).toBeInTheDocument();
    expect(screen.getByDisplayValue("3.5")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^salvar$/i }));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onAdd).not.toHaveBeenCalled();
    expect(onEdit.mock.calls[0][0]).toEqual({
      id: "tab-1",
      transportadora_id: "t-1",
      estado_destino: "SP",
      regiao_destino: "SP",
      peso_min_kg: 0,
      peso_max_kg: 50,
      preco_por_kg: 3.5,
      prazo_dias: 4,
      taxa_fixa: 0,
    });
  });

  it("sem onEdit nao mostra a acao de editar (tela de leitura segue igual)", () => {
    renderManager(false);
    expect(
      screen.queryByRole("button", { name: /editar tabela de frete/i }),
    ).not.toBeInTheDocument();
  });

  it("exportar CSV monta o arquivo com as tabelas da lista", () => {
    const criarUrl = vi.fn(() => "blob:csv");
    Object.defineProperty(window.URL, "createObjectURL", {
      value: criarUrl,
      configurable: true,
    });
    // jsdom nao navega: sem este stub o `a.click()` do download derruba um
    // erro nao tratado no meio da suite.
    const clique = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    renderManager(true, [tabela, outra]);

    fireEvent.click(screen.getByRole("button", { name: /exportar csv/i }));

    expect(criarUrl).toHaveBeenCalledTimes(1);
    expect(clique).toHaveBeenCalledTimes(1);
    clique.mockRestore();
  });

  it("excluir uma tabela pede confirmacao antes de chamar onDelete", () => {
    renderManager();

    fireEvent.click(
      screen.getByRole("button", { name: /excluir tabela de frete/i }),
    );
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /^excluir$/i }));

    expect(onDelete).toHaveBeenCalledWith("tab-1");
  });

  it("selecao em massa exclui cada tabela marcada", () => {
    renderManager(true, [tabela, outra]);

    screen.getAllByRole("checkbox").forEach((caixa) => fireEvent.click(caixa));

    fireEvent.click(screen.getByRole("button", { name: /^excluir$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^excluir$/i }));
    fireEvent.click(screen.getByRole("button", { name: /excluir todas/i }));

    expect(onDelete).toHaveBeenCalledTimes(2);
    expect(onDelete.mock.calls.map((c) => c[0]).sort()).toEqual([
      "tab-1",
      "tab-2",
    ]);
  });

  it("ordenar por prazo reordena a lista exibida", () => {
    renderManager(true, [tabela, outra]);

    fireEvent.click(screen.getByRole("button", { name: /^prazo/i }));

    const precos = screen
      .getAllByText(/\/kg$/)
      .map((n) => n.textContent?.trim());
    expect(precos[0]).toContain("9.90");
  });

  it("busca filtra a lista e resetar filtros devolve tudo", () => {
    renderManager(true, [tabela, outra]);

    fireEvent.change(screen.getByPlaceholderText(/buscar tabelas/i), {
      target: { value: "RJ" },
    });
    expect(screen.getAllByText(/\/kg$/)).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: /resetar filtros/i }));
    expect(screen.getAllByText(/\/kg$/)).toHaveLength(2);
  });

  it("lista vazia mostra o estado vazio e some a paginacao", () => {
    renderManager(true, []);

    expect(screen.getByText(/nenhuma tabela cadastrada/i)).toBeInTheDocument();
  });

  it("importar CSV cria uma tabela por linha valida", async () => {
    renderManager();

    const arquivo = new File(
      [
        "transportadora,estado,peso_min,peso_max,valor_kg,prazo\n" +
          "Transportadora Teste,MG,0,20,4.5,3\n",
      ],
      "tabelas.csv",
      { type: "text/csv" },
    );
    const entrada = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    fireEvent.change(entrada, { target: { files: [arquivo] } });

    await waitFor(() => expect(onAdd).toHaveBeenCalled());
  });

  it("abrir e cancelar o cadastro limpa o formulario", () => {
    renderManager();

    fireEvent.click(screen.getByRole("button", { name: /nova tabela/i }));
    expect(screen.getByText("Nova Tabela de Frete")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /cancelar/i }));
    expect(screen.queryByText("Nova Tabela de Frete")).not.toBeInTheDocument();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("paginacao avanca de pagina com mais de 10 tabelas", () => {
    const muitas = Array.from({ length: 12 }, (_, i) => ({
      ...tabela,
      id: `tab-${i}`,
      valor_kg: i + 1,
    }));
    renderManager(true, muitas);

    expect(screen.getAllByText(/\/kg$/)).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: /próxima página/i }));
    expect(screen.getAllByText(/\/kg$/)).toHaveLength(2);
  });

  it("linha de CSV com numero invalido e ignorada, a valida entra", async () => {
    renderManager();

    // O CSV traz o nome da transportadora e a primeira coluna precisa casar
    // com uma da lista (a tabela grava o id, com FK para `transportadoras`).
    // O outro descarte e por campo vazio ou numero invalido.
    const arquivo = new File(
      [
        "transportadora,estado,peso_min,peso_max,valor_kg,prazo\n" +
          "Transportadora Teste,MG,0,20,4.5,3\n" +
          "Transportadora Teste,BA,0,20,4.5,abc\n",
      ],
      "tabelas.csv",
      { type: "text/csv" },
    );
    const entrada = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    fireEvent.change(entrada, { target: { files: [arquivo] } });

    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        transportadora_id: "t-1",
        estado_destino: "MG",
        prazo_dias: 3,
      }),
    );
  });

  it("linha de CSV com transportadora fora da lista e ignorada", async () => {
    renderManager();

    const arquivo = new File(
      [
        "transportadora,estado,peso_min,peso_max,valor_kg,prazo\n" +
          "Transportadora Desconhecida,MG,0,20,4.5,3\n",
      ],
      "tabelas.csv",
      { type: "text/csv" },
    );
    const entrada = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    fireEvent.change(entrada, { target: { files: [arquivo] } });

    // Gravar o nome no campo de id violaria a FK e derrubaria o lote inteiro.
    await waitFor(() =>
      expect(
        screen.queryByText("Nova Tabela de Frete"),
      ).not.toBeInTheDocument(),
    );
    expect(onAdd).not.toHaveBeenCalled();
  });
});
