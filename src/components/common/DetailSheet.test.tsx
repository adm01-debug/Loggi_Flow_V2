import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { DetailSheet } from "./DetailSheet";

const baseProps = {
  open: true,
  onOpenChange: vi.fn(),
  title: "Pedido #123",
  subtitle: "Detalhes do pedido",
  fields: [
    { label: "Cliente", value: "ACME Ltda" },
    { label: "Valor", value: <span>R$ 1.200,00</span> },
    { label: "Observação", value: "Entregar no período da manhã", fullWidth: true },
  ],
};

describe("DetailSheet", () => {
  it("mostra título, subtítulo e campos quando aberto", () => {
    render(<DetailSheet {...baseProps} />);

    expect(screen.getByText("Pedido #123")).toBeInTheDocument();
    expect(screen.getByText("Detalhes do pedido")).toBeInTheDocument();
    expect(screen.getByText("Cliente")).toBeInTheDocument();
    expect(screen.getByText("ACME Ltda")).toBeInTheDocument();
    expect(screen.getByText("R$ 1.200,00")).toBeInTheDocument();
    expect(screen.getByText("Entregar no período da manhã")).toBeInTheDocument();
  });

  it("nao mostra conteudo quando fechado", () => {
    render(<DetailSheet {...baseProps} open={false} />);
    expect(screen.queryByText("Pedido #123")).not.toBeInTheDocument();
  });

  it("dispara as acoes de editar, excluir e abrir", () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const onExternalLink = vi.fn();
    render(
      <DetailSheet
        {...baseProps}
        actions={{ onEdit, onDelete, onExternalLink }}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /editar/i }));
    fireEvent.click(screen.getByRole("button", { name: /excluir/i }));
    fireEvent.click(screen.getByRole("button", { name: /abrir/i }));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onExternalLink).toHaveBeenCalledTimes(1);
  });

  it("mostra badge e conteudo extra", () => {
    render(
      <DetailSheet {...baseProps} badge={{ label: "Pago", variant: "secondary" }}>
        <p>Histórico de eventos</p>
      </DetailSheet>
    );

    expect(screen.getByText("Pago")).toBeInTheDocument();
    expect(screen.getByText("Histórico de eventos")).toBeInTheDocument();
  });

  it("pede fechamento ao apertar Esc", () => {
    const onOpenChange = vi.fn();
    render(<DetailSheet {...baseProps} onOpenChange={onOpenChange} />);
    fireEvent.keyDown(document.activeElement || document.body, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("nao renderiza rodape quando nao ha acoes", () => {
    render(<DetailSheet {...baseProps} />);
    expect(screen.queryByRole("button", { name: /editar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /excluir/i })).not.toBeInTheDocument();
  });
});
