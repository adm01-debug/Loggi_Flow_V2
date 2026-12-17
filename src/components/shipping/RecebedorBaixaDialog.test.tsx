import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RecebedorBaixaDialog } from "./RecebedorBaixaDialog";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

function abrir(
  props: Partial<Parameters<typeof RecebedorBaixaDialog>[0]> = {},
) {
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <ConfirmProvider>
      <RecebedorBaixaDialog
        open
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
        {...props}
      />
    </ConfirmProvider>,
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

describe("descartar o que foi digitado", () => {
  it("Esc com o formulario alterado pede confirmacao e so fecha ao descartar", async () => {
    const onOpenChange = vi.fn();
    abrir({ onOpenChange });
    digitar("Ana Lima");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(
      await screen.findByText("Descartar o que foi digitado?"),
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Descartar" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
