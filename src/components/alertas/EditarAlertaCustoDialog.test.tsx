import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { AlertaCusto } from "@/hooks/logistics/useCostAlerts";

const { mutateMock, estado } = vi.hoisted(() => ({
  mutateMock: vi.fn(),
  estado: { isPending: false },
}));

vi.mock("@/hooks/logistics/useEditarAlertaCusto", () => ({
  useEditarAlertaCusto: () => ({
    mutate: mutateMock,
    isPending: estado.isPending,
  }),
}));

import { EditarAlertaCustoDialog } from "./EditarAlertaCustoDialog";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

const renderEnvolvido = (ui: React.ReactElement) =>
  render(<ConfirmProvider>{ui}</ConfirmProvider>);

const alerta: AlertaCusto = {
  id: "a-1",
  tipo: "global",
  transportadora_id: null,
  estado_destino: null,
  limite_mensal: 5000,
  limite_por_entrega: null,
  ativo: true,
  notificar_percentual: 80,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  created_by: null,
};

describe("EditarAlertaCustoDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    estado.isPending = false;
  });

  it("não renderiza nada com alerta nulo", () => {
    renderEnvolvido(
      <EditarAlertaCustoDialog alerta={null} onOpenChange={vi.fn()} />,
    );
    expect(screen.queryByText("Editar alerta de custo")).toBeNull();
  });

  it("abre preenchido com os valores atuais do alerta", () => {
    renderEnvolvido(
      <EditarAlertaCustoDialog alerta={alerta} onOpenChange={vi.fn()} />,
    );
    expect(screen.getByLabelText(/limite mensal/i)).toHaveValue(5000);
    expect(screen.getByLabelText(/avisar a partir de/i)).toHaveValue(80);
  });

  it("envia o payload validado com o id do alerta", () => {
    renderEnvolvido(
      <EditarAlertaCustoDialog alerta={alerta} onOpenChange={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText(/limite mensal/i), {
      target: { value: "7500" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(mutateMock).toHaveBeenCalledTimes(1);
    expect(mutateMock.mock.calls[0][0]).toMatchObject({
      id: "a-1",
      tipo: "global",
      limite_mensal: 7500,
      notificar_percentual: 80,
    });
  });

  it("mostra o erro e não grava com limite inválido", () => {
    renderEnvolvido(
      <EditarAlertaCustoDialog alerta={alerta} onOpenChange={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText(/limite mensal/i), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(mutateMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/maior que zero/i);
  });

  it("desabilita os botões enquanto salva", () => {
    estado.isPending = true;
    renderEnvolvido(
      <EditarAlertaCustoDialog alerta={alerta} onOpenChange={vi.fn()} />,
    );
    expect(screen.getByRole("button", { name: /salvar/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
  });

  it("Cancelar fecha o diálogo", () => {
    const onOpenChange = vi.fn();
    renderEnvolvido(
      <EditarAlertaCustoDialog alerta={alerta} onOpenChange={onOpenChange} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("descartar o que foi digitado", () => {
  it("Esc com o formulario alterado pede confirmacao e so fecha ao descartar", async () => {
    const onOpenChange = vi.fn();
    renderEnvolvido(
      <EditarAlertaCustoDialog alerta={alerta} onOpenChange={onOpenChange} />,
    );
    fireEvent.change(screen.getByLabelText(/limite mensal/i), {
      target: { value: "7500" },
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
