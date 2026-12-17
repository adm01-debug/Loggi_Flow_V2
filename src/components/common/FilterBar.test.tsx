import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FilterBar } from "./FilterBar";

// Select do shadcn usa Radix (portal + pointer capture), que o jsdom não
// simula bem; troca por um <select> nativo real para testar a troca de
// filtro de verdade, igual ao padrão já usado em QuotationForm.test.tsx.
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
      {children}
    </select>
  ),
  SelectTrigger: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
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

describe("FilterBar", () => {
  it("chama onSearchChange com o texto digitado", () => {
    const onSearchChange = vi.fn();
    render(
      <FilterBar
        search=""
        onSearchChange={onSearchChange}
        searchPlaceholder="Buscar pedido"
      />,
    );
    fireEvent.change(screen.getByPlaceholderText("Buscar pedido"), {
      target: { value: "123" },
    });
    expect(onSearchChange).toHaveBeenCalledWith("123");
  });

  it("só mostra o botão de limpar busca quando há texto", () => {
    const { rerender } = render(
      <FilterBar search="" onSearchChange={vi.fn()} />,
    );
    expect(screen.queryByLabelText("Limpar busca")).not.toBeInTheDocument();

    const onSearchChange = vi.fn();
    rerender(<FilterBar search="abc" onSearchChange={onSearchChange} />);
    const clearButton = screen.getByLabelText("Limpar busca");
    fireEvent.click(clearButton);
    expect(onSearchChange).toHaveBeenCalledWith("");
  });

  it("renderiza o select de status só quando statusOptions e onStatusChange existem", () => {
    const { rerender } = render(
      <FilterBar search="" onSearchChange={vi.fn()} />,
    );
    expect(screen.queryByText("Ativo")).not.toBeInTheDocument();

    const onStatusChange = vi.fn();
    rerender(
      <FilterBar
        search=""
        onSearchChange={vi.fn()}
        status="all"
        onStatusChange={onStatusChange}
        statusOptions={[{ value: "ativo", label: "Ativo" }]}
      />,
    );
    fireEvent.change(screen.getByText("Ativo").closest("select")!, {
      target: { value: "ativo" },
    });
    expect(onStatusChange).toHaveBeenCalledWith("ativo");
  });

  it("renderiza um select por extraFilter e propaga a troca", () => {
    const onChange = vi.fn();
    render(
      <FilterBar
        search=""
        onSearchChange={vi.fn()}
        extraFilters={[
          {
            key: "transportadora",
            value: "all",
            onChange,
            options: [{ value: "rte", label: "RTE" }],
            label: "Transportadora",
          },
        ]}
      />,
    );
    fireEvent.change(screen.getByText("RTE").closest("select")!, {
      target: { value: "rte" },
    });
    expect(onChange).toHaveBeenCalledWith("rte");
  });

  it("mostra 'Resetar Filtros' só com hasActiveFilters e chama onClearFilters", () => {
    const { rerender } = render(
      <FilterBar search="" onSearchChange={vi.fn()} />,
    );
    expect(screen.queryByText("Resetar Filtros")).not.toBeInTheDocument();

    const onClearFilters = vi.fn();
    rerender(
      <FilterBar
        search=""
        onSearchChange={vi.fn()}
        hasActiveFilters
        onClearFilters={onClearFilters}
      />,
    );
    fireEvent.click(screen.getByText("Resetar Filtros"));
    expect(onClearFilters).toHaveBeenCalledTimes(1);
  });

  it("mostra a contagem total quando filtrado é igual ao original, e o detalhe quando difere", () => {
    const { rerender } = render(
      <FilterBar
        search=""
        onSearchChange={vi.fn()}
        totalFiltered={10}
        totalOriginal={10}
      />,
    );
    expect(screen.getByText("10 registros")).toBeInTheDocument();

    rerender(
      <FilterBar
        search=""
        onSearchChange={vi.fn()}
        totalFiltered={3}
        totalOriginal={10}
      />,
    );
    expect(screen.getByText("3 de 10 registros")).toBeInTheDocument();
  });

  it("renderiza o conteúdo de `acoes` dentro da busca", () => {
    render(
      <FilterBar
        search=""
        onSearchChange={vi.fn()}
        acoes={<button type="button">Ler QR</button>}
      />,
    );
    expect(screen.getByText("Ler QR")).toBeInTheDocument();
  });
});
