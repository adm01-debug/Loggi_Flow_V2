import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { RecebedorBaixaDialog } from "./RecebedorBaixaDialog";

function abrir(
  props: Partial<Parameters<typeof RecebedorBaixaDialog>[0]> = {},
) {
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <RecebedorBaixaDialog
      open
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
      {...props}
    />,
  );
  return { onConfirm, onOpenChange };
}

function digitar(valor: string) {
  fireEvent.change(screen.getByLabelText(/quem recebeu/i), {
    target: { value: valor },
  });
}

describe("RecebedorBaixaDialog", () => {
  it("não confirma com o nome vazio e mostra o erro", async () => {
    const { onConfirm } = abrir();
    fireEvent.click(screen.getByRole("button", { name: /confirmar entrega/i }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /nome de quem recebeu/i,
    );
  });

  it("não confirma só com espaços", () => {
    const { onConfirm } = abrir();
    digitar("   ");
    fireEvent.click(screen.getByRole("button", { name: /confirmar entrega/i }));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("confirma com o nome aparado", () => {
    const { onConfirm } = abrir();
    digitar("  Ana Lima ");
    fireEvent.click(screen.getByRole("button", { name: /confirmar entrega/i }));
    expect(onConfirm).toHaveBeenCalledWith("Ana Lima");
  });

  it("limita o campo a 120 caracteres", () => {
    abrir();
    expect(screen.getByLabelText(/quem recebeu/i)).toHaveAttribute(
      "maxlength",
      "120",
    );
  });

  it("cancelar fecha sem confirmar", () => {
    const { onConfirm, onOpenChange } = abrir();
    fireEvent.click(screen.getByRole("button", { name: /cancelar/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("desabilita os botões enquanto grava", () => {
    abrir({ isLoading: true });
    expect(
      screen.getByRole("button", { name: /confirmar entrega/i }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: /cancelar/i })).toBeDisabled();
  });
});
