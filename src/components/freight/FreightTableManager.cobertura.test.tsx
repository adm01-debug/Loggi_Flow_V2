import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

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

const base = {
  transportadora_id: "t-1",
  transportadora_nome: "Transportadora Teste",
  peso_min: 0,
  peso_max: 50,
  prazo_dias: 4,
};
const sp = { ...base, id: "tab-1", estado_destino: "SP", valor_kg: 3.5 };
const rj = { ...base, id: "tab-2", estado_destino: "RJ", valor_kg: 9.9 };

describe("FreightTableManager - cobertura de fluxos", () => {
  const onAdd = vi.fn();
  const onDelete = vi.fn();
  const onEdit = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function montar(lista = [sp], extra: { isLoading?: boolean } = {}) {
    return render(
      <FreightTableManager
        tabelasList={lista}
        transportadoras={[{ id: "t-1", nome_fantasia: "Transportadora Teste" }]}
        isLoading={extra.isLoading ?? false}
        onAdd={onAdd}
        onDelete={onDelete}
        onEdit={onEdit}
      />,
    );
  }

  const selectComOpcao = (root: HTMLElement | Document, texto: string) =>
    within(root as HTMLElement)
      .getAllByRole("combobox")
      .find((el) => within(el).queryByText(texto)) as HTMLSelectElement;

  it("cria uma tabela: Criar só habilita com transportadora e estado e envia o payload completo", () => {
    montar([]);
    fireEvent.click(screen.getByRole("button", { name: /nova tabela/i }));
    const dialogo = screen.getByRole("dialog");
    const criar = within(dialogo).getByRole("button", { name: "Criar" });
    expect(criar).toBeDisabled();

    fireEvent.change(selectComOpcao(dialogo, "Transportadora Teste"), {
      target: { value: "t-1" },
    });
    expect(criar).toBeDisabled();
    fireEvent.change(selectComOpcao(dialogo, "MG"), {
      target: { value: "MG" },
    });
    expect(criar).toBeEnabled();

    const [pMin, pMax, valor, prazo] =
      within(dialogo).getAllByRole("spinbutton");
    fireEvent.change(pMin, { target: { value: "5" } });
    fireEvent.change(pMax, { target: { value: "80" } });
    fireEvent.change(valor, { target: { value: "7.25" } });
    fireEvent.change(prazo, { target: { value: "6" } });
    fireEvent.click(criar);

    expect(onAdd).toHaveBeenCalledWith({
      transportadora_id: "t-1",
      estado_destino: "MG",
      regiao_destino: "MG",
      peso_min_kg: 5,
      peso_max_kg: 80,
      preco_por_kg: 7.25,
      prazo_dias: 6,
      taxa_fixa: 0,
      ativo: true,
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("depois de criar, o formulário volta aos valores padrão", () => {
    montar([]);
    fireEvent.click(screen.getByRole("button", { name: /nova tabela/i }));
    let dialogo = screen.getByRole("dialog");
    fireEvent.change(selectComOpcao(dialogo, "Transportadora Teste"), {
      target: { value: "t-1" },
    });
    fireEvent.change(selectComOpcao(dialogo, "MG"), {
      target: { value: "MG" },
    });
    fireEvent.change(within(dialogo).getAllByRole("spinbutton")[1], {
      target: { value: "999" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Criar" }));

    fireEvent.click(screen.getByRole("button", { name: /nova tabela/i }));
    dialogo = screen.getByRole("dialog");
    const [pMin, pMax, valor, prazo] = within(dialogo)
      .getAllByRole("spinbutton")
      .map((el) => (el as HTMLInputElement).value);
    expect([pMin, pMax, valor, prazo]).toEqual(["0", "100", "0", "5"]);
    expect(
      within(dialogo).getByRole("button", { name: "Criar" }),
    ).toBeDisabled();
  });

  it("edição: alterar campos e salvar envia os novos valores para onEdit", () => {
    montar([sp]);
    fireEvent.click(
      screen.getByRole("button", { name: /editar tabela de frete/i }),
    );
    const dialogo = screen.getByRole("dialog");
    fireEvent.change(selectComOpcao(dialogo, "MG"), {
      target: { value: "BA" },
    });
    const [pMin, pMax, valor, prazo] =
      within(dialogo).getAllByRole("spinbutton");
    fireEvent.change(pMin, { target: { value: "1" } });
    fireEvent.change(pMax, { target: { value: "60" } });
    fireEvent.change(valor, { target: { value: "4.2" } });
    fireEvent.change(prazo, { target: { value: "9" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Salvar" }));

    expect(onEdit).toHaveBeenCalledWith({
      id: "tab-1",
      transportadora_id: "t-1",
      estado_destino: "BA",
      regiao_destino: "BA",
      peso_min_kg: 1,
      peso_max_kg: 60,
      preco_por_kg: 4.2,
      prazo_dias: 9,
      taxa_fixa: 0,
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("fechar a edição com Esc descarta o alvo e a próxima abertura é cadastro limpo", () => {
    montar([sp]);
    fireEvent.click(
      screen.getByRole("button", { name: /editar tabela de frete/i }),
    );
    fireEvent.keyDown(screen.getByRole("dialog"), {
      key: "Escape",
      code: "Escape",
    });
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /nova tabela/i }));
    const dialogo = screen.getByRole("dialog");
    expect(
      within(dialogo).getByText("Nova Tabela de Frete"),
    ).toBeInTheDocument();
    expect(
      (within(dialogo).getAllByRole("spinbutton")[2] as HTMLInputElement).value,
    ).toBe("0");
    expect(
      within(dialogo).getByRole("button", { name: "Criar" }),
    ).toBeDisabled();
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("mostra só o spinner enquanto carrega (sem lista, vazio ou paginação)", () => {
    const { container } = montar([sp], { isLoading: true });
    expect(container.querySelector(".animate-spin")).not.toBeNull();
    expect(screen.queryByText(/\/kg$/)).toBeNull();
    expect(screen.queryByText(/nenhuma tabela cadastrada/i)).toBeNull();
  });

  it("filtro por estado reduz a lista e Resetar filtros volta para todos", () => {
    montar([sp, rj]);
    const filtro = selectComOpcao(document.body, "RJ");
    fireEvent.change(filtro, { target: { value: "RJ" } });
    expect(screen.getAllByText(/\/kg$/)).toHaveLength(1);
    expect(screen.getByText("R$ 9.90/kg")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /resetar filtros/i }));
    expect(screen.getAllByText(/\/kg$/)).toHaveLength(2);
    expect(selectComOpcao(document.body, "RJ").value).toBe("all");
  });

  it("filtro por estado sem resultados mostra o estado vazio", () => {
    montar([sp]);
    fireEvent.change(selectComOpcao(document.body, "RJ"), {
      target: { value: "RJ" },
    });
    expect(screen.getByText(/nenhuma tabela cadastrada/i)).toBeInTheDocument();
  });

  it("navega entre páginas: última, anterior, primeira", () => {
    const muitas = Array.from({ length: 25 }, (_, i) => ({
      ...sp,
      id: `tab-${i}`,
      valor_kg: i + 1,
    }));
    montar(muitas);
    expect(screen.getAllByText(/\/kg$/)).toHaveLength(10);

    fireEvent.click(screen.getByRole("button", { name: "Última página" }));
    expect(screen.getAllByText(/\/kg$/)).toHaveLength(5);
    expect(screen.getByText("R$ 25.00/kg")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Página anterior" }));
    expect(screen.getAllByText(/\/kg$/)).toHaveLength(10);
    expect(screen.getByText("R$ 11.00/kg")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Primeira página" }));
    expect(screen.getByText("R$ 1.00/kg")).toBeInTheDocument();
  });

  it("seleção: marcar mostra a barra, Selecionar todos marca tudo e limpar desmarca", () => {
    montar([sp, rj]);
    const caixas = screen.getAllByRole("checkbox");
    fireEvent.click(caixas[0]);
    expect(screen.getByText("1 de 2 selecionado(s)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Selecionar todos" }));
    expect(screen.getByText("2 de 2 selecionado(s)")).toBeInTheDocument();

    const barra = screen.getByText("2 de 2 selecionado(s)").closest("div")!
      .parentElement as HTMLElement;
    fireEvent.click(within(barra).getAllByRole("button").pop()!);
    expect(screen.queryByText(/selecionado\(s\)/)).toBeNull();
  });

  it("cancelar a exclusão individual não chama onDelete", () => {
    montar([sp]);
    fireEvent.click(
      screen.getByRole("button", { name: /excluir tabela de frete/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByText("Excluir tabela de frete?")).toBeNull();
  });

  it("cancelar a exclusão em massa mantém a seleção e não exclui", () => {
    montar([sp, rj]);
    screen.getAllByRole("checkbox").forEach((c) => fireEvent.click(c));
    fireEvent.click(screen.getByRole("button", { name: /^excluir$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^excluir$/i }));
    expect(screen.getByText("Excluir 2 tabelas?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByText("Excluir 2 tabelas?")).toBeNull();
  });
});
