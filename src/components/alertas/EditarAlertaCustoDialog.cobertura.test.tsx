import { createContext, useContext, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { AlertaCusto } from "@/hooks/logistics/useCostAlerts";

const h = vi.hoisted(() => ({ mutate: vi.fn() }));

vi.mock("@/hooks/logistics/useEditarAlertaCusto", () => ({
  useEditarAlertaCusto: () => ({ mutate: h.mutate, isPending: false }),
}));

// O Select do Radix depende de APIs de ponteiro que o jsdom não tem; este
// substituto mantém o contrato (value/onValueChange/SelectItem).
vi.mock("@/components/ui/select", () => {
  const Ctx = createContext<(v: string) => void>(() => undefined);
  return {
    Select: ({
      value,
      onValueChange,
      children,
    }: {
      value: string;
      onValueChange: (v: string) => void;
      children: ReactNode;
    }) => (
      <Ctx.Provider value={onValueChange}>
        <div data-testid="select" data-value={value}>
          {children}
        </div>
      </Ctx.Provider>
    ),
    SelectTrigger: ({ id, children }: { id?: string; children: ReactNode }) => (
      <div data-trigger={id}>{children}</div>
    ),
    SelectValue: () => null,
    SelectContent: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    SelectItem: ({
      value,
      children,
    }: {
      value: string;
      children: ReactNode;
    }) => {
      const onChange = useContext(Ctx);
      return (
        <button type="button" data-item={value} onClick={() => onChange(value)}>
          {children}
        </button>
      );
    },
  };
});

import { EditarAlertaCustoDialog } from "./EditarAlertaCustoDialog";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

const renderEnvolvido = (ui: React.ReactElement) =>
  render(<ConfirmProvider>{ui}</ConfirmProvider>);

const base: AlertaCusto = {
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

const transportadoras = [
  { id: "t-1", nome_fantasia: "Rápido Log" },
  { id: "t-2", nome_fantasia: null },
];

function abrir(alerta: AlertaCusto, onOpenChange = vi.fn()) {
  renderEnvolvido(
    <EditarAlertaCustoDialog
      alerta={alerta}
      transportadoras={transportadoras}
      onOpenChange={onOpenChange}
    />,
  );
  return onOpenChange;
}

function escolherTipo(valor: string) {
  const seletor = screen
    .getAllByTestId("select")
    .find((s) => within(s).queryByRole("button", { name: /Global/ }));
  expect(seletor).toBeDefined();
  const item = (seletor as HTMLElement).querySelector(`[data-item="${valor}"]`);
  fireEvent.click(item as HTMLElement);
}

function salvar() {
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
}

describe("EditarAlertaCustoDialog (cobertura)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("alerta global não mostra os campos de transportadora nem de estado", () => {
    abrir(base);
    expect(screen.queryByText("Transportadora")).toBeNull();
    expect(screen.queryByText("Estado de destino")).toBeNull();
  });

  it("trocar o tipo para transportadora exibe o seletor de transportadora", () => {
    abrir(base);
    escolherTipo("transportadora");
    expect(screen.getByText("Transportadora")).toBeInTheDocument();
    expect(screen.getByText("Rápido Log")).toBeInTheDocument();
  });

  it("transportadora sem nome fantasia usa o id como rótulo", () => {
    abrir(base);
    escolherTipo("transportadora");
    expect(screen.getByRole("button", { name: "t-2" })).toBeInTheDocument();
  });

  it("transportadora do alerta que saiu da lista é acrescentada às opções", () => {
    abrir({
      ...base,
      tipo: "transportadora",
      transportadora_id: "t-9",
      transportadora: { id: "t-9", nome_fantasia: "Antiga Express" },
    } as AlertaCusto);
    expect(screen.getByText("Antiga Express")).toBeInTheDocument();
  });

  it("transportadora presente na lista não é duplicada", () => {
    abrir({
      ...base,
      tipo: "transportadora",
      transportadora_id: "t-1",
      transportadora: { id: "t-1", nome_fantasia: "Rápido Log" },
    } as AlertaCusto);
    expect(screen.getAllByText("Rápido Log")).toHaveLength(1);
  });

  it("transportadora sem seleção bloqueia o salvamento com mensagem", () => {
    abrir(base);
    escolherTipo("transportadora");
    salvar();
    expect(h.mutate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Selecione a transportadora.",
    );
  });

  it("salva alerta por transportadora com o id escolhido", () => {
    abrir(base);
    escolherTipo("transportadora");
    fireEvent.click(screen.getByRole("button", { name: "Rápido Log" }));
    salvar();
    expect(h.mutate).toHaveBeenCalledTimes(1);
    expect(h.mutate.mock.calls[0][0]).toEqual({
      id: "a-1",
      tipo: "transportadora",
      transportadora_id: "t-1",
      estado_destino: null,
      limite_mensal: 5000,
      limite_por_entrega: null,
      notificar_percentual: 80,
      ativo: true,
    });
  });

  it("tipo rota exibe estados e exige a escolha de um", () => {
    abrir(base);
    escolherTipo("rota");
    expect(screen.getByText("Estado de destino")).toBeInTheDocument();
    salvar();
    expect(h.mutate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Selecione o estado de destino.",
    );
  });

  it("salva alerta por rota com o estado escolhido", () => {
    abrir(base);
    escolherTipo("rota");
    fireEvent.click(screen.getByRole("button", { name: "SP" }));
    salvar();
    expect(h.mutate.mock.calls[0][0]).toMatchObject({
      tipo: "rota",
      estado_destino: "SP",
      transportadora_id: null,
    });
  });

  it("limite por entrega inválido mostra o erro e não grava", () => {
    abrir(base);
    fireEvent.change(screen.getByLabelText(/limite por entrega/i), {
      target: { value: "-3" },
    });
    salvar();
    expect(h.mutate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/maior que zero/i);
  });

  it("limite por entrega válido vai no payload", () => {
    abrir(base);
    fireEvent.change(screen.getByLabelText(/limite por entrega/i), {
      target: { value: "120.5" },
    });
    salvar();
    expect(h.mutate.mock.calls[0][0]).toMatchObject({
      limite_por_entrega: 120.5,
    });
  });

  it("percentual fora de 1 a 100 mostra o erro e não grava", () => {
    abrir(base);
    fireEvent.change(screen.getByLabelText(/avisar a partir de/i), {
      target: { value: "150" },
    });
    salvar();
    expect(h.mutate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/entre 1 e 100/i);
  });

  it("corrigir o formulário depois de um erro limpa as mensagens ao salvar", () => {
    abrir(base);
    const campo = screen.getByLabelText(/limite mensal/i);
    fireEvent.change(campo, { target: { value: "0" } });
    salvar();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    fireEvent.change(campo, { target: { value: "900" } });
    salvar();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(h.mutate).toHaveBeenCalledTimes(1);
  });

  it("o interruptor Alerta ativo muda o campo ativo do payload", () => {
    abrir(base);
    fireEvent.click(screen.getByRole("switch", { name: "Alerta ativo" }));
    salvar();
    expect(h.mutate.mock.calls[0][0]).toMatchObject({ ativo: false });
  });

  it("sucesso na gravação fecha o diálogo", () => {
    const onOpenChange = abrir(base);
    salvar();
    const opcoes = h.mutate.mock.calls[0][1] as { onSuccess: () => void };
    expect(onOpenChange).not.toHaveBeenCalled();
    opcoes.onSuccess();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("alerta de rota abre com o estado atual e sem o campo de transportadora", () => {
    abrir({ ...base, tipo: "rota", estado_destino: "RJ" });
    expect(screen.getByText("Estado de destino")).toBeInTheDocument();
    expect(screen.queryByText("Transportadora")).toBeNull();
    salvar();
    expect(h.mutate.mock.calls[0][0]).toMatchObject({
      tipo: "rota",
      estado_destino: "RJ",
    });
  });
});
