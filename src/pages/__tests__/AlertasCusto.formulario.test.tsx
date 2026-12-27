import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AlertasCusto from "../AlertasCusto";

// Linhas no formato real de `alertas_custo`: a tabela nao tem nome nem origem.
const mocks = vi.hoisted(() => ({
  alertas: [] as Array<Record<string, unknown>>,
  criar: vi.fn(),
  confirmar: vi.fn(),
}));

const mutation = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: true }),
}));
vi.mock("@/hooks/logistics/useCostAlerts", () => ({
  useCostAlerts: () => ({
    alertas: mocks.alertas,
    notificacoes: [],
    transportadoras: [{ id: "t-1", nome_fantasia: "Rodonaves" }],
    costCheckResults: [],
    costCheckError: false,
    isLoadingAlertas: false,
    isErrorAlertas: false,
    checkCosts: vi.fn(),
    createAlerta: {
      mutate: mocks.criar,
      mutateAsync: mocks.criar,
      isPending: false,
    },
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
  useConfirm: () => ({ confirm: mocks.confirmar, confirmDelete: vi.fn() }),
}));

window.HTMLElement.prototype.scrollIntoView = vi.fn();

const abrir = () =>
  render(
    <MemoryRouter initialEntries={["/alertas-custo"]}>
      <AlertasCusto />
    </MemoryRouter>,
  );

const escolher = (campo: HTMLElement, opcao: string) => {
  fireEvent.keyDown(campo, { key: "ArrowDown" });
  fireEvent.keyDown(screen.getByRole("option", { name: opcao }), {
    key: "Enter",
  });
};

const preencher = (rotulo: RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), {
    target: { value: valor },
  });

const abrirNovo = () => {
  abrir();
  fireEvent.click(screen.getByRole("button", { name: /Novo Alerta/ }));
};

const criar = () =>
  fireEvent.click(screen.getByRole("button", { name: "Criar" }));

const BASE = {
  limite_por_entrega: null,
  ativo: true,
  created_by: null,
};

describe("AlertasCusto - novo alerta", () => {
  beforeEach(() => {
    mocks.alertas = [];
    mocks.criar.mockReset();
    mocks.confirmar.mockReset();
  });

  it("Esc não descarta o que foi digitado sem confirmar", () => {
    abrirNovo();
    preencher(/limite mensal/i, "1500");
    fireEvent.keyDown(screen.getByLabelText(/limite mensal/i), {
      key: "Escape",
    });
    expect(screen.getByLabelText(/limite mensal/i)).toHaveValue(1500);
    act(() => mocks.confirmar.mock.calls[0]?.[0].onConfirm());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("só pede o que é gravado: sem nome, origem nem limite por entrega", () => {
    abrirNovo();
    expect(screen.queryByLabelText("Nome")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Origem")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/limite por entrega/i),
    ).not.toBeInTheDocument();
  });

  it("grava o alerta global com o limite e o percentual informados", () => {
    abrirNovo();
    preencher(/limite mensal/i, "1500");
    preencher(/avisar a partir de/i, "90");
    criar();
    expect(mocks.criar.mock.calls[0]?.[0]).toEqual({
      ...BASE,
      tipo: "global",
      transportadora_id: null,
      estado_destino: null,
      limite_mensal: 1500,
      notificar_percentual: 90,
    });
  });

  it("grava o alerta por estado de destino como rota", () => {
    abrirNovo();
    escolher(screen.getByLabelText("Tipo"), "Por estado de destino");
    escolher(screen.getByLabelText("Estado de destino"), "SP");
    preencher(/limite mensal/i, "800");
    criar();
    expect(mocks.criar.mock.calls[0]?.[0]).toEqual({
      ...BASE,
      tipo: "rota",
      transportadora_id: null,
      estado_destino: "SP",
      limite_mensal: 800,
      notificar_percentual: 80,
    });
  });

  it("grava o alerta da transportadora escolhida", () => {
    abrirNovo();
    escolher(screen.getByLabelText("Tipo"), "Por transportadora");
    escolher(screen.getByLabelText("Transportadora"), "Rodonaves");
    preencher(/limite mensal/i, "2000");
    criar();
    expect(mocks.criar.mock.calls[0]?.[0]).toMatchObject({
      tipo: "transportadora",
      transportadora_id: "t-1",
      estado_destino: null,
    });
  });
});

describe("AlertasCusto - lista", () => {
  beforeEach(() => {
    const linha = { ativo: true, created_at: "2026-12-01T10:00:00.000Z" };
    mocks.alertas = [
      { ...linha, id: "a-1", tipo: "global", limite_mensal: 100 },
      {
        ...linha,
        id: "a-2",
        tipo: "rota",
        estado_destino: "SP",
        limite_mensal: 200,
      },
    ];
  });

  it("identifica cada alerta pelo que ele acompanha", () => {
    abrir();
    expect(
      screen.getByRole("button", { name: "Editar Total Geral" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Editar Rota SP" }),
    ).toBeInTheDocument();
  });

  it("filtra pelo tipo gravado no banco", () => {
    abrir();
    escolher(
      screen.getByRole("combobox", { name: "Filtrar por status" }),
      "Por estado de destino",
    );
    expect(
      screen.getByRole("button", { name: "Editar Rota SP" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Editar Total Geral" }),
    ).not.toBeInTheDocument();
  });
});
