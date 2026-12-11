import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LogisticaReversa } from "@/hooks/logistics/useLogisticaReversaReal";

const mocks = vi.hoisted(() => ({ toastErro: vi.fn() }));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: mocks.toastErro },
}));

vi.mock("@/hooks/logistics/useLogisticaReversaReal", () => ({
  useVinculosReversa: () => ({
    clientes: {
      isLoading: false,
      isError: false,
      data: [{ id: "c1", razao_social: "Acme Ltda", nome_fantasia: null }],
    },
    entregas: {
      isLoading: false,
      isError: false,
      data: [
        {
          id: "e1",
          numero_entrega: "ENT-1",
          codigo_rastreamento: "BR123",
          cliente_id: "c1",
        },
      ],
    },
  }),
}));

import { LogisticaReversaFormDialog } from "./LogisticaReversaFormDialog";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

const renderEnvolvido = (ui: React.ReactElement) =>
  render(<ConfirmProvider>{ui}</ConfirmProvider>);

const item = {
  id: "r1",
  entrega_id: "e1",
  cliente_id: "c1",
  motivo: "Avaria",
  descricao_detalhada: null,
  status: "pendente",
  prioridade: "alta",
  codigo_rastreio_reverso: null,
  valor_estorno: 50,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  created_by: null,
} as LogisticaReversa;

describe("LogisticaReversaFormDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("edição envia cliente, entrega e o novo valor de estorno", () => {
    const onSubmit = vi.fn();
    renderEnvolvido(
      <LogisticaReversaFormDialog
        open
        onOpenChange={vi.fn()}
        item={item}
        isSaving={false}
        onSubmit={onSubmit}
      />,
    );
    expect(
      screen.getByText("Editar Solicitação de Logística Reversa"),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Valor de estorno (R$)"), {
      target: { value: "1.234,50" },
    });
    fireEvent.click(screen.getByText("Salvar alterações"));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        cliente_id: "c1",
        entrega_id: "e1",
        valor_estorno: 1234.5,
      }),
    );
  });

  it("valor inválido bloqueia o envio e avisa", () => {
    const onSubmit = vi.fn();
    renderEnvolvido(
      <LogisticaReversaFormDialog
        open
        onOpenChange={vi.fn()}
        item={null}
        isSaving={false}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.change(screen.getByLabelText("Motivo *"), {
      target: { value: "Produto errado" },
    });
    fireEvent.change(screen.getByLabelText("Valor de estorno (R$)"), {
      target: { value: "abc" },
    });
    fireEvent.click(screen.getByText("Criar Solicitação"));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(mocks.toastErro).toHaveBeenCalled();
  });

  it("nova solicitação sem vínculo envia nulls", () => {
    const onSubmit = vi.fn();
    renderEnvolvido(
      <LogisticaReversaFormDialog
        open
        onOpenChange={vi.fn()}
        item={null}
        isSaving={false}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.change(screen.getByLabelText("Motivo *"), {
      target: { value: "Produto errado" },
    });
    fireEvent.click(screen.getByText("Criar Solicitação"));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        cliente_id: null,
        entrega_id: null,
        valor_estorno: null,
      }),
    );
  });
});

describe("descartar o que foi digitado", () => {
  it("Esc com o formulario alterado pede confirmacao e so fecha ao descartar", async () => {
    const onOpenChange = vi.fn();
    renderEnvolvido(
      <LogisticaReversaFormDialog
        open
        onOpenChange={onOpenChange}
        item={item}
        isSaving={false}
        onSubmit={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText("Valor de estorno (R$)"), {
      target: { value: "99,90" },
    });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(
      await screen.findByText("Descartar o que foi digitado?"),
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Descartar" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
