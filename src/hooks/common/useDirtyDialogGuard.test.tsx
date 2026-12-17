import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { useDirtyDialogGuard } from "./useDirtyDialogGuard";

function Sonda({
  isDirty,
  confirm,
  onClose,
  captura,
}: {
  isDirty: boolean;
  confirm: ReturnType<typeof vi.fn>;
  onClose: () => void;
  captura?: (evento: Event) => void;
}) {
  const guard = useDirtyDialogGuard({
    isDirty,
    confirm: confirm as never,
    onConfirmClose: onClose,
  });
  const fora = (event: Event) => {
    captura?.(event);
    guard.onInteractOutside(event);
  };
  return (
    <div data-testid="sonda" onPointerDown={(event) => fora(event.nativeEvent)}>
      <button
        onClick={() =>
          guard.onEscapeKeyDown(
            new KeyboardEvent("keydown", { key: "Escape", cancelable: true }),
          )
        }
      >
        esc
      </button>
      <button
        data-testid="esc-real"
        onClick={() =>
          guard.onEscapeKeyDown(
            new KeyboardEvent("keydown", { key: "Escape", cancelable: true }),
          )
        }
      >
        esc-real
      </button>
    </div>
  );
}

describe("useDirtyDialogGuard", () => {
  it("Esc com formul\u00e1rio sujo pede confirma\u00e7\u00e3o em vez de fechar", () => {
    const confirm = vi.fn();
    const onClose = vi.fn();
    const { getByText } = render(
      <Sonda isDirty confirm={confirm} onClose={onClose} />,
    );
    fireEvent.click(getByText("esc-real"));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls[0][0].title).toContain("Descartar");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Esc impede o fechamento nativo do modal", () => {
    const recebido: { ev: KeyboardEvent | null } = { ev: null };
    const confirm = vi.fn();
    const onClose = vi.fn();
    function SondaEsc() {
      const guard = useDirtyDialogGuard({
        isDirty: true,
        confirm: confirm as never,
        onConfirmClose: onClose,
      });
      return (
        <button
          data-testid="esc"
          onClick={() => {
            recebido.ev = new KeyboardEvent("keydown", {
              key: "Escape",
              cancelable: true,
            });
            guard.onEscapeKeyDown(recebido.ev);
          }}
        />
      );
    }
    const { getByTestId } = render(<SondaEsc />);
    fireEvent.click(getByTestId("esc"));
    expect(recebido.ev?.defaultPrevented).toBe(true);
  });

  it("ao confirmar o descarte, o modal fecha", () => {
    const confirm = vi.fn();
    const onClose = vi.fn();
    const { getByText } = render(
      <Sonda isDirty confirm={confirm} onClose={onClose} />,
    );
    fireEvent.click(getByText("esc-real"));
    act(() => {
      confirm.mock.calls[0][0].onConfirm();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Esc com formul\u00e1rio limpo fecha direto", () => {
    const confirm = vi.fn();
    const onClose = vi.fn();
    function SondaLimpa() {
      const guard = useDirtyDialogGuard({
        isDirty: false,
        confirm: confirm as never,
        onConfirmClose: onClose,
      });
      return (
        <button
          data-testid="esc"
          onClick={() => {
            const ev = new KeyboardEvent("keydown", {
              key: "Escape",
              cancelable: true,
            });
            guard.onEscapeKeyDown(ev);
            expect(ev.defaultPrevented).toBe(false);
          }}
        />
      );
    }
    const { getByTestId } = render(<SondaLimpa />);
    fireEvent.click(getByTestId("esc"));
    expect(confirm).not.toHaveBeenCalled();
  });

  it("clique fora com dados pede confirma\u00e7\u00e3o", () => {
    const confirm = vi.fn();
    const onClose = vi.fn();
    let recebido: Event | undefined;
    const { getByTestId } = render(
      <Sonda
        isDirty
        confirm={confirm}
        onClose={onClose}
        captura={(evento) => {
          recebido = evento;
        }}
      />,
    );
    fireEvent.pointerDown(getByTestId("sonda"));
    expect(recebido as Event | undefined).toBeDefined();
    expect(recebido as unknown as Event).toHaveProperty(
      "defaultPrevented",
      true,
    );
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("clique fora com dados limpos não pergunta nada", () => {
    const confirm = vi.fn();
    const onClose = vi.fn();
    let recebido: Event | undefined;
    const { getByTestId } = render(
      <Sonda
        isDirty={false}
        confirm={confirm}
        onClose={onClose}
        captura={(evento) => {
          recebido = evento;
        }}
      />,
    );
    fireEvent.pointerDown(getByTestId("sonda"));
    expect(recebido).toBeDefined();
    expect(recebido?.defaultPrevented).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
  });
});
