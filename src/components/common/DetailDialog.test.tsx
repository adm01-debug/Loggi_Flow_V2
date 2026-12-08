import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DetailDialog } from "./DetailDialog";

/**
 * Etapa 147 do PLANO_UX_NAVEGACAO_200_ETAPAS: dialogo com nome acessivel
 * (titulo real), foco preso dentro dele e Esc fechando pelo proprio dialogo.
 * O retorno do foco ao gatilho ja e coberto em ui/dialog.test.tsx (etapa 081).
 */
function Janela({ onOpenChange }: { onOpenChange: (aberto: boolean) => void }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button onClick={() => setAberto(true)}>Abrir detalhe</button>
      <DetailDialog
        open={aberto}
        onOpenChange={(valor) => {
          onOpenChange(valor);
          setAberto(valor);
        }}
        title="Entrega ENT-2026-0001"
        footer={<button>Confirmar</button>}
      >
        <p>Corpo do detalhe</p>
      </DetailDialog>
    </>
  );
}

describe("DetailDialog: foco e teclado (etapa 147)", () => {
  it("abre com o titulo como nome acessivel e o foco dentro do dialogo", async () => {
    render(<Janela onOpenChange={() => {}} />);
    screen.getByRole("button", { name: "Abrir detalhe" }).click();

    const dialogo = await screen.findByRole("dialog");
    expect(dialogo.getAttribute("data-state")).toBe("open");
    expect(
      screen.getByRole("heading", { name: "Entrega ENT-2026-0001" }),
    ).toBeTruthy();
    await new Promise((r) => setTimeout(r, 30));
    expect(dialogo.contains(document.activeElement)).toBe(true);
  });

  it("Esc fecha o dialogo e nao deixa o foco solto atras dele", async () => {
    const onOpenChange = vi.fn();
    render(<Janela onOpenChange={onOpenChange} />);
    screen.getByRole("button", { name: "Abrir detalhe" }).click();
    const dialogo = await screen.findByRole("dialog");
    await new Promise((r) => setTimeout(r, 30));
    expect(dialogo.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(dialogo, { key: "Escape" });
    await new Promise((r) => setTimeout(r, 60));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
