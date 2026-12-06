import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FreightTableManager } from "./FreightTableManager";

// `useFreightQuotation` ja tinha `updateTabelaFrete`, mas nem o
// `useQuotationFlow` o repassava nem a tela o chamava: corrigir o preco de uma
// faixa de peso exigia excluir a tabela e cadastrar de novo. Este teste fixa a
// edicao, inclusive a conversao dos nomes de campo que a tela usa
// (peso_min/valor_kg) para os do banco (peso_min_kg/preco_por_kg).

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

  function renderManager(comEdicao = true) {
    return render(
      <FreightTableManager
        tabelasList={[tabela]}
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
    });
  });

  it("sem onEdit nao mostra a acao de editar (tela de leitura segue igual)", () => {
    renderManager(false);
    expect(
      screen.queryByRole("button", { name: /editar tabela de frete/i }),
    ).not.toBeInTheDocument();
  });
});
