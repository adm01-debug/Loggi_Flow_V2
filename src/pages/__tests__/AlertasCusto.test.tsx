import { beforeEach, describe, expect, it, vi } from "vitest";
import { render as renderBase, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AlertasCusto from "../AlertasCusto";

// A pagina usa os hooks de URL (etapas 174-183); o teste nasceu antes deles.
const render = (ui: React.ReactElement) =>
  renderBase(
    <MemoryRouter initialEntries={["/alertas-custo"]}>{ui}</MemoryRouter>,
  );

const mocks = vi.hoisted(() => ({
  isAdmin: false,
  alertas: [] as Array<Record<string, unknown>>,
  isLoadingAlertas: false,
  isErrorAlertas: false,
}));

const mutation = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: mocks.isAdmin }),
}));
vi.mock("@/hooks/logistics/useCostAlerts", () => ({
  useCostAlerts: () => ({
    alertas: mocks.alertas,
    notificacoes: [],
    transportadoras: [],
    isLoadingAlertas: mocks.isLoadingAlertas,
    isErrorAlertas: mocks.isErrorAlertas,
    checkCosts: vi.fn(),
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
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/alertas/EditarAlertaCustoDialog", () => ({
  EditarAlertaCustoDialog: () => null,
}));

const RESTRICAO = "Somente administradores gerenciam alertas de custo";

const alerta = {
  id: "a-1",
  tipo: "rota",
  estado_destino: "SP",
  limite_mensal: 500,
  ativo: true,
  created_at: "2026-12-01T10:00:00.000Z",
};

describe("AlertasCusto - visibilidade por papel", () => {
  beforeEach(() => {
    mocks.isAdmin = false;
    mocks.alertas = [];
    mocks.isLoadingAlertas = false;
    mocks.isErrorAlertas = false;
  });

  it("nao-admin com leitura vazia ve a explicacao e nenhuma acao de escrita", () => {
    render(<AlertasCusto />);
    expect(screen.getByText(RESTRICAO)).toBeInTheDocument();
    expect(screen.queryByText("Novo Alerta")).not.toBeInTheDocument();
    expect(screen.queryByText("Verificar")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Nenhum alerta configurado"),
    ).not.toBeInTheDocument();
  });

  it("nao-admin enquanto carrega nao ve a mensagem de restricao", () => {
    mocks.isLoadingAlertas = true;
    render(<AlertasCusto />);
    expect(screen.queryByText(RESTRICAO)).not.toBeInTheDocument();
  });

  it("erro de leitura mantem o estado de erro, sem dizer que falta permissao", () => {
    mocks.isErrorAlertas = true;
    render(<AlertasCusto />);
    expect(
      screen.getByText("Erro ao carregar alertas de custo"),
    ).toBeInTheDocument();
    expect(screen.queryByText(RESTRICAO)).not.toBeInTheDocument();
  });

  it("admin sem alertas ve a tela normal com acoes habilitadas", () => {
    mocks.isAdmin = true;
    render(<AlertasCusto />);
    expect(screen.getByText("Nenhum alerta configurado")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Novo Alerta/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Verificar/ })).toBeEnabled();
  });

  it("admin com alerta pode editar e alternar", () => {
    mocks.isAdmin = true;
    mocks.alertas = [alerta];
    render(<AlertasCusto />);
    expect(
      screen.getByRole("button", { name: "Editar Rota SP" }),
    ).toBeEnabled();
    expect(screen.getByRole("switch")).toBeEnabled();
  });

  it("nao-admin com dados (defesa) ve a lista com acoes desabilitadas", () => {
    mocks.alertas = [alerta];
    render(<AlertasCusto />);
    expect(screen.getByText("Rota SP")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Editar Rota SP" }),
    ).toBeDisabled();
    expect(screen.getByRole("switch")).toBeDisabled();
    expect(screen.getByRole("button", { name: /Novo Alerta/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Verificar/ })).toBeDisabled();
  });
});
