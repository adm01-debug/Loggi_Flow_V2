import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

// Radix Select não abre em jsdom: troca por <select> nativo equivalente.
vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
    children?: React.ReactNode;
  }) => (
    <select
      value={value ?? ""}
      onChange={(e) => onValueChange?.(e.target.value)}
    >
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  SelectItem: ({
    value,
    children,
  }: {
    value: string;
    children?: React.ReactNode;
  }) => <option value={value}>{children}</option>,
}));

import { FreightTableManager } from "./FreightTableManager";

const TRANSPORTADORAS = [{ id: "t-1", nome_fantasia: "Transportadora Teste" }];

const comTaxa = {
  id: "tab-1",
  transportadora_id: "t-1",
  transportadora_nome: "Transportadora Teste",
  estado_destino: "SP",
  peso_min: 0,
  peso_max: 50,
  valor_kg: 3.5,
  prazo_dias: 4,
  taxa_fixa: 18.9,
};

/**
 * A cotação soma taxa fixa + preço/kg x peso (useFreightQuotation.tsx:158-159).
 * Esta tela gravava `taxa_fixa: 0` em todo cadastro e em toda linha importada, e
 * a edição nem enviava o campo — então uma transportadora com taxa entrava
 * barata demais e não havia como corrigir pela tela. Cada teste aqui cobre um
 * dos três caminhos que gravavam zero.
 */
describe("FreightTableManager - taxa fixa", () => {
  const onAdd = vi.fn();
  const onEdit = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function montar(lista = [comTaxa]) {
    return render(
      <FreightTableManager
        tabelasList={lista}
        transportadoras={TRANSPORTADORAS}
        isLoading={false}
        onAdd={onAdd}
        onDelete={vi.fn()}
        onEdit={onEdit}
      />,
    );
  }

  const selectComOpcao = (escopo: HTMLElement, texto: string) =>
    within(escopo)
      .getAllByRole("combobox")
      .find((s) => within(s).queryByText(texto)) as HTMLSelectElement;

  const arquivoInput = () =>
    document.querySelector('input[type="file"]') as HTMLInputElement;

  function enviarCsv(conteudo: string) {
    const arquivo = new File([conteudo], "t.csv", { type: "text/csv" });
    fireEvent.change(arquivoInput(), { target: { files: [arquivo] } });
  }

  it("cadastro envia a taxa digitada, não zero", () => {
    montar([]);
    fireEvent.click(screen.getByRole("button", { name: /nova tabela/i }));
    const dialogo = screen.getByRole("dialog");

    fireEvent.change(selectComOpcao(dialogo, "Transportadora Teste"), {
      target: { value: "t-1" },
    });
    fireEvent.change(selectComOpcao(dialogo, "MG"), { target: { value: "MG" } });
    fireEvent.change(
      within(dialogo).getByLabelText(/taxa fixa/i),
      { target: { value: "25.5" } },
    );
    fireEvent.click(within(dialogo).getByRole("button", { name: "Criar" }));

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0][0]).toMatchObject({ taxa_fixa: 25.5 });
  });

  it("edição pré-preenche a taxa existente e a devolve intacta ao salvar", () => {
    montar();
    fireEvent.click(
      screen.getByRole("button", { name: /editar tabela de frete/i }),
    );
    const dialogo = screen.getByRole("dialog");

    // Sem o pré-preenchimento, salvar zerava a taxa que já estava no banco.
    expect(within(dialogo).getByLabelText(/taxa fixa/i)).toHaveValue(18.9);

    fireEvent.click(within(dialogo).getByRole("button", { name: "Salvar" }));
    expect(onEdit.mock.calls[0][0]).toMatchObject({ taxa_fixa: 18.9 });
  });

  it("edição grava a taxa alterada", () => {
    montar();
    fireEvent.click(
      screen.getByRole("button", { name: /editar tabela de frete/i }),
    );
    const dialogo = screen.getByRole("dialog");
    fireEvent.change(within(dialogo).getByLabelText(/taxa fixa/i), {
      target: { value: "7" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Salvar" }));

    expect(onEdit.mock.calls[0][0]).toMatchObject({ taxa_fixa: 7 });
  });

  it("importação CSV lê a 7ª coluna como taxa fixa", async () => {
    montar([]);
    enviarCsv(
      "transportadora,estado,peso_min,peso_max,valor_kg,prazo,taxa_fixa\n" +
        "Transportadora Teste,SP,0,50,3.5,4,12.75",
    );

    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(onAdd.mock.calls[0][0]).toMatchObject({
      estado_destino: "SP",
      preco_por_kg: 3.5,
      taxa_fixa: 12.75,
    });
  });

  it("planilha antiga de 6 colunas continua importando, com taxa zero", async () => {
    montar([]);
    enviarCsv(
      "transportadora,estado,peso_min,peso_max,valor_kg,prazo\n" +
        "Transportadora Teste,RJ,0,50,9.9,3",
    );

    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(onAdd.mock.calls[0][0]).toMatchObject({
      estado_destino: "RJ",
      taxa_fixa: 0,
    });
    expect(toastSuccess).toHaveBeenCalledWith("Importados 1 registros.");
  });

  it("taxa inválida reprova a linha em vez de entrar como zero", async () => {
    montar([]);
    enviarCsv(
      "transportadora,estado,peso_min,peso_max,valor_kg,prazo,taxa_fixa\n" +
        "Transportadora Teste,SP,0,50,3.5,4,abc\n" +
        "Transportadora Teste,BA,0,50,3.5,4,-2",
    );

    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    expect(onAdd).not.toHaveBeenCalled();
    expect(toastSuccess).toHaveBeenCalledWith(
      "Importados 0 registros (2 ignorados).",
    );
  });
});
