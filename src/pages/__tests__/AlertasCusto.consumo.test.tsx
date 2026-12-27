import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { toast } from "sonner";
import AlertasCusto from "../AlertasCusto";

const mocks = vi.hoisted(() => ({
  resultados: [] as Array<Record<string, unknown>>,
  erro: false,
  checkCosts: vi.fn(),
}));

const alerta = {
  id: "a-1",
  tipo: "rota",
  estado_destino: "SP",
  limite_mensal: 1000,
  ativo: true,
  created_at: "2026-12-01T10:00:00.000Z",
};
const mutation = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };

vi.mock("sonner", () => ({
  toast: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: true }),
}));
vi.mock("@/hooks/logistics/useCostAlerts", () => ({
  useCostAlerts: () => ({
    alertas: [alerta],
    notificacoes: [],
    transportadoras: [],
    costCheckResults: mocks.resultados,
    costCheckError: mocks.erro,
    isLoadingAlertas: false,
    isErrorAlertas: false,
    checkCosts: mocks.checkCosts,
    createAlerta: mutation,
    deleteAlerta: mutation,
    updateAlerta: mutation,
    markAsRead: mutation,
    markAllAsRead: mutation,
  }),
}));
vi.mock("@/hooks/logistics/useFreteSobreNf", () => ({
  useFreteSobreNf: () => ({
    alertas: [],
    limites: { cif: 30, fob: 30, cortesia: 100 },
    setLimites: vi.fn(),
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("@/hooks/logistics/useSmartAlerts", () => ({
  useSmartAlerts: () => undefined,
}));
vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => ({ confirmDelete: vi.fn() }),
}));
vi.mock("@/components/alertas/EditarAlertaCustoDialog", () => ({
  EditarAlertaCustoDialog: () => null,
}));

const abrir = () =>
  render(
    <MemoryRouter initialEntries={["/alertas-custo"]}>
      <AlertasCusto />
    </MemoryRouter>,
  );

const resultado = {
  alerta,
  valor_atual: 1250,
  percentual: 125,
  status: "exceeded",
};

describe("AlertasCusto - consumo dos limites", () => {
  beforeEach(() => {
    mocks.resultados = [resultado];
    mocks.erro = false;
    mocks.checkCosts.mockReset().mockResolvedValue([resultado]);
  });

  it("mostra gasto, limite, percentual e situação de cada alerta", () => {
    abrir();
    // O painel de consumo e a lista chamam o alerta pelo mesmo nome.
    expect(screen.getAllByText("Rota SP")).toHaveLength(2);
    expect(
      screen.getByText(/R\$\s1\.250,00 de R\$\s1\.000,00/),
    ).toBeInTheDocument();
    expect(screen.getByText("125.0% do limite")).toBeInTheDocument();
    expect(screen.getByText("Limite estourado")).toBeInTheDocument();
  });

  it("avisa o resultado depois de Verificar", async () => {
    abrir();
    fireEvent.click(screen.getByRole("button", { name: /Verificar/ }));
    await waitFor(() =>
      expect(toast.warning).toHaveBeenCalledWith(
        "Verificação concluída: 1 limite pede atenção",
      ),
    );
  });

  it("mostra erro com nova tentativa quando a leitura das entregas falha", () => {
    mocks.erro = true;
    abrir();
    expect(screen.getByText("Erro ao calcular o consumo")).toBeInTheDocument();
  });
});
