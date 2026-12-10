import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Pagination } from "./Pagination";

// Select do shadcn usa Radix (portal + pointer capture), que o jsdom não
// simula bem; troca por um <select> nativo real para testar a troca de
// pageSize de verdade, igual ao padrão já usado em QuotationForm.test.tsx.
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
      aria-label="itens-por-pagina"
      value={value ?? ""}
      onChange={(e) => onValueChange?.(e.target.value)}
    >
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

function baseProps() {
  return {
    currentPage: 2,
    totalPages: 5,
    totalItems: 48,
    pageSize: 10,
    startIndex: 11,
    endIndex: 20,
    hasNextPage: true,
    hasPrevPage: true,
    pageSizeOptions: [10, 25, 50],
    onPageChange: vi.fn(),
    onPageSizeChange: vi.fn(),
    onNextPage: vi.fn(),
    onPrevPage: vi.fn(),
    onFirstPage: vi.fn(),
    onLastPage: vi.fn(),
  };
}

describe("Pagination", () => {
  it("não renderiza nada quando a lista está vazia", () => {
    const props = { ...baseProps(), totalItems: 0 };
    const { container } = render(<Pagination {...props} />);
    expect(container.firstChild).toBeNull();
  });

  it("mostra o intervalo e a página atual", () => {
    render(<Pagination {...baseProps()} />);
    expect(
      screen.getByText("Mostrando 11 a 20 de 48 registros"),
    ).toBeInTheDocument();
    expect(screen.getByText("Página 2 de 5")).toBeInTheDocument();
  });

  it("desabilita primeira/anterior quando não há página anterior", () => {
    render(<Pagination {...baseProps()} hasPrevPage={false} />);
    expect(screen.getByLabelText("Primeira página")).toBeDisabled();
    expect(screen.getByLabelText("Página anterior")).toBeDisabled();
    expect(screen.getByLabelText("Próxima página")).not.toBeDisabled();
  });

  it("desabilita próxima/última quando não há página seguinte", () => {
    render(<Pagination {...baseProps()} hasNextPage={false} />);
    expect(screen.getByLabelText("Próxima página")).toBeDisabled();
    expect(screen.getByLabelText("Última página")).toBeDisabled();
    expect(screen.getByLabelText("Página anterior")).not.toBeDisabled();
  });

  it("chama onNextPage/onPrevPage/onFirstPage/onLastPage ao clicar", () => {
    const props = baseProps();
    render(<Pagination {...props} />);
    fireEvent.click(screen.getByLabelText("Próxima página"));
    fireEvent.click(screen.getByLabelText("Página anterior"));
    fireEvent.click(screen.getByLabelText("Primeira página"));
    fireEvent.click(screen.getByLabelText("Última página"));
    expect(props.onNextPage).toHaveBeenCalledTimes(1);
    expect(props.onPrevPage).toHaveBeenCalledTimes(1);
    expect(props.onFirstPage).toHaveBeenCalledTimes(1);
    expect(props.onLastPage).toHaveBeenCalledTimes(1);
  });

  it("chama onPageSizeChange com o número escolhido, não a string", () => {
    const props = baseProps();
    render(<Pagination {...props} />);
    fireEvent.change(screen.getByLabelText("itens-por-pagina"), {
      target: { value: "25" },
    });
    expect(props.onPageSizeChange).toHaveBeenCalledWith(25);
  });
});
