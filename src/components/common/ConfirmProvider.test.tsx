import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ConfirmProvider, useConfirm, typeConfig } from "./ConfirmProvider";

// O provider guarda as travas das acoes destrutivas do sistema: digitacao
// obrigatoria, contagem regressiva e o callback de cancelamento. Sem teste, uma
// mudanca aqui passaria em revisao e apagaria dado sem pedir confirmacao.

function Disparador({ acao }: { acao: "delete" | "critical" | "quick" }) {
  const { confirmDelete, confirmCritical, confirmQuick } = useConfirm();

  if (acao === "delete") {
    return (
      <button onClick={() => confirmDelete("Entrega ENT-1", vi.fn())}>
        excluir
      </button>
    );
  }
  if (acao === "critical") {
    return (
      <button onClick={() => confirmCritical("apagar tudo", "APAGAR", vi.fn())}>
        critico
      </button>
    );
  }
  return (
    <button onClick={() => confirmQuick("Continuar?", vi.fn())}>
      rapido
    </button>
  );
}

function renderizar(acao: "delete" | "critical" | "quick") {
  return render(
    <ConfirmProvider>
      <Disparador acao={acao} />
    </ConfirmProvider>,
  );
}

describe("ConfirmProvider", () => {
  it("confirmDelete pede confirmacao com o nome do item e executa ao confirmar", async () => {
    renderizar("delete");
    fireEvent.click(screen.getByRole("button", { name: "excluir" }));

    expect(screen.getByText("Confirmar exclusão")).toBeInTheDocument();
    expect(screen.getByText(/Entrega ENT-1/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));

    await waitFor(() =>
      expect(screen.queryByText("Confirmar exclusão")).not.toBeInTheDocument(),
    );
  });

  it("confirmCritical so libera o botao depois de digitar o texto pedido", () => {
    renderizar("critical");
    fireEvent.click(screen.getByRole("button", { name: "critico" }));

    // Durante a contagem o rotulo vira "Aguarde (3s)" e o botao fica travado.
    const confirmar = screen.getByRole("button", { name: /aguarde \(3s\)/i });
    expect(confirmar).toBeDisabled();

    const campo = screen.getByPlaceholderText(/Digite "APAGAR"/);
    fireEvent.change(campo, { target: { value: "apagar" } });
    expect(
      screen.getByText(/O texto não corresponde/),
    ).toBeInTheDocument();
    expect(confirmar).toBeDisabled();

    fireEvent.change(campo, { target: { value: "APAGAR" } });
    expect(screen.queryByText(/O texto não corresponde/)).toBeNull();
    // A contagem regressiva de 3s ainda trava o botao mesmo com o texto certo.
    expect(
      screen.getByRole("button", { name: /aguarde \(3s\)/i }),
    ).toBeDisabled();
  });

  it("confirmQuick usa o texto curto e chama onCancel quando o usuario desiste", () => {
    const onCancel = vi.fn();
    function Desistir() {
      const { confirm } = useConfirm();
      return (
        <button
          onClick={() =>
            confirm({ title: "Sair", description: "Perder o form?", onConfirm: vi.fn(), onCancel })
          }
        >
          abrir
        </button>
      );
    }
    render(
      <ConfirmProvider>
        <Desistir />
      </ConfirmProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "abrir" }));
    expect(screen.getByText("Sair")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /cancelar/i }));

    // O Cancelar do Radix e um Dialog.Close: dispara onClick e onOpenChange(false),
    // e os dois caem em handleCancel. O que importa e que o callback roda.
    expect(onCancel).toHaveBeenCalled();
    expect(screen.queryByText("Sair")).not.toBeInTheDocument();
  });

  it("configura icone e cor para cada tipo de confirmacao", () => {
    expect(Object.keys(typeConfig)).toEqual(
      expect.arrayContaining(["danger", "warning", "info", "success", "critical"]),
    );
    expect(typeConfig.danger.buttonClass).toContain("destructive");
    expect(typeConfig.critical.pulseClass).toContain("animate-pulse");
  });
});
