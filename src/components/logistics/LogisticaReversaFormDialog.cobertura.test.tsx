import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { LogisticaReversa } from "@/hooks/logistics/useLogisticaReversaReal";

// Vínculos cliente/entrega, rótulos, estados de carga/erro, prioridade e botões
// do formulário de logística reversa. Validação de valor/envio básico:
// LogisticaReversaFormDialog.test.

const mocks = vi.hoisted(() => ({
  vinculos: {
    clientes: { isLoading: false, isError: false, data: [] as unknown[] },
    entregas: { isLoading: false, isError: false, data: [] as unknown[] },
  },
  habilitado: vi.fn(),
  toastErro: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: mocks.toastErro },
}));

vi.mock("@/hooks/logistics/useLogisticaReversaReal", () => ({
  useVinculosReversa: (enabled: boolean) => {
    mocks.habilitado(enabled);
    return mocks.vinculos;
  },
}));

import { LogisticaReversaFormDialog } from "./LogisticaReversaFormDialog";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

const renderEnvolvido = (ui: React.ReactElement) =>
  render(<ConfirmProvider>{ui}</ConfirmProvider>);

const clientes = [
  { id: "c1", razao_social: "Acme Ltda", nome_fantasia: "Acme" },
  { id: "c2", razao_social: "Beta SA", nome_fantasia: "Beta Store" },
  { id: "c3", razao_social: "Gama ME", nome_fantasia: "Gama ME" },
];
const entregas = [
  {
    id: "e1",
    numero_entrega: "ENT-1",
    codigo_rastreamento: "BR111",
    cliente_id: "c1",
  },
  {
    id: "e2",
    numero_entrega: "ENT-2",
    codigo_rastreamento: null,
    cliente_id: "c2",
  },
  {
    id: "e3",
    numero_entrega: "ENT-3",
    codigo_rastreamento: "BR333",
    cliente_id: null,
  },
];

const itemBase = {
  id: "r1",
  entrega_id: null,
  cliente_id: null,
  motivo: "Avaria",
  descricao_detalhada: "Caixa amassada",
  status: "pendente",
  prioridade: "baixa",
  codigo_rastreio_reverso: "RR-9",
  valor_estorno: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  created_by: null,
} as LogisticaReversa;

function abrir(item: LogisticaReversa | null = null, isSaving = false) {
  const props = { onOpenChange: vi.fn(), onSubmit: vi.fn() };
  renderEnvolvido(
    <LogisticaReversaFormDialog
      open
      item={item}
      isSaving={isSaving}
      {...props}
    />,
  );
  return props;
}

/** Radix Select: abre pelo teclado e clica na opção. */
async function escolher(rotulo: RegExp | string, opcao: RegExp | string) {
  fireEvent.keyDown(screen.getByLabelText(rotulo), { key: "Enter" });
  fireEvent.click(await screen.findByRole("option", { name: opcao }));
}

const nomesDasOpcoes = () =>
  screen.getAllByRole("option").map((o) => o.textContent);

const preencherMotivo = () =>
  fireEvent.change(screen.getByLabelText("Motivo *"), {
    target: { value: "Produto errado" },
  });

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.vinculos = {
    clientes: { isLoading: false, isError: false, data: clientes },
    entregas: { isLoading: false, isError: false, data: entregas },
  };
});

describe("LogisticaReversaFormDialog — vínculos", () => {
  it("carrega os vínculos com o formulário aberto", () => {
    abrir();
    expect(mocks.habilitado).toHaveBeenCalledWith(true);
    expect(
      screen.getByText("Nova Solicitação de Logística Reversa"),
    ).toBeInTheDocument();
  });

  it("rótulo do cliente inclui o nome fantasia só quando ele difere da razão social", async () => {
    abrir();
    fireEvent.keyDown(screen.getByLabelText("Cliente"), { key: "Enter" });
    await screen.findByRole("option", { name: "Sem cliente" });
    expect(nomesDasOpcoes()).toEqual([
      "Sem cliente",
      "Acme Ltda (Acme)",
      "Beta SA (Beta Store)",
      "Gama ME",
    ]);
  });

  it("rótulo da entrega traz o código de rastreio quando existe", async () => {
    abrir();
    fireEvent.keyDown(screen.getByLabelText("Entrega"), { key: "Enter" });
    await screen.findByRole("option", { name: "Sem entrega" });
    expect(nomesDasOpcoes()).toEqual([
      "Sem entrega",
      "ENT-1 · BR111",
      "ENT-2",
      "ENT-3 · BR333",
    ]);
  });

  it("escolher cliente restringe as entregas às dele", async () => {
    abrir();
    await escolher("Cliente", "Beta SA (Beta Store)");
    fireEvent.keyDown(screen.getByLabelText("Entrega"), { key: "Enter" });
    await screen.findByRole("option", { name: "Sem entrega" });
    expect(nomesDasOpcoes()).toEqual(["Sem entrega", "ENT-2"]);
  });

  it("escolher entrega sem cliente herda o cliente da entrega", async () => {
    const { onSubmit } = abrir();
    await escolher("Entrega", "ENT-1 · BR111");
    preencherMotivo();
    fireEvent.click(screen.getByText("Criar Solicitação"));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ cliente_id: "c1", entrega_id: "e1" }),
    );
  });

  it("entrega sem cliente não preenche o cliente", async () => {
    const { onSubmit } = abrir();
    await escolher("Entrega", "ENT-3 · BR333");
    preencherMotivo();
    fireEvent.click(screen.getByText("Criar Solicitação"));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ cliente_id: null, entrega_id: "e3" }),
    );
  });

  it("trocar para um cliente de outra entrega limpa a entrega escolhida", async () => {
    const { onSubmit } = abrir();
    await escolher("Entrega", "ENT-1 · BR111");
    await escolher("Cliente", "Beta SA (Beta Store)");
    preencherMotivo();
    fireEvent.click(screen.getByText("Criar Solicitação"));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ cliente_id: "c2", entrega_id: null }),
    );
  });

  it("trocar para o mesmo cliente da entrega mantém a entrega", async () => {
    const { onSubmit } = abrir();
    await escolher("Entrega", "ENT-1 · BR111");
    await escolher("Cliente", "Acme Ltda (Acme)");
    preencherMotivo();
    fireEvent.click(screen.getByText("Criar Solicitação"));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ cliente_id: "c1", entrega_id: "e1" }),
    );
  });

  it("voltar para Sem cliente desfaz o cliente herdado e mantém a entrega", async () => {
    const { onSubmit } = abrir();
    await escolher("Entrega", "ENT-2");
    await escolher("Cliente", "Sem cliente");
    preencherMotivo();
    fireEvent.click(screen.getByText("Criar Solicitação"));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ cliente_id: null, entrega_id: "e2" }),
    );
  });
});

describe("LogisticaReversaFormDialog — edição com vínculos fora da lista", () => {
  it("cliente e entrega vinculados que não vieram na lista continuam selecionáveis", async () => {
    abrir({
      ...itemBase,
      cliente_id: "c-sumiu",
      entrega_id: "e-sumiu",
      clientes: { razao_social: "Cliente Antigo SA" },
      entregas: {
        id: "e-sumiu",
        codigo_rastreamento: "BR-OLD",
        numero_entrega: "NF-OLD",
        endereco_entrega: "Rua Antiga, 1 - Centro, Sao Paulo - SP - 01310-100",
        contato_cliente: null,
      },
    });

    expect(
      screen.getByText("Editar Solicitação de Logística Reversa"),
    ).toBeInTheDocument();
    fireEvent.keyDown(screen.getByLabelText("Cliente"), { key: "Enter" });
    expect(
      await screen.findByRole("option", { name: "Cliente Antigo SA" }),
    ).toBeInTheDocument();
  });

  it("sem os dados do join usa os textos genéricos e preserva os ids ao salvar", async () => {
    const { onSubmit } = abrir({
      ...itemBase,
      cliente_id: "c-sumiu",
      entrega_id: "e-sumiu",
    });
    fireEvent.keyDown(screen.getByLabelText("Entrega"), { key: "Enter" });
    expect(
      await screen.findByRole("option", { name: "Entrega vinculada" }),
    ).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });

    fireEvent.click(screen.getByText("Salvar alterações"));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        cliente_id: "c-sumiu",
        entrega_id: "e-sumiu",
        motivo: "Avaria",
        descricao_detalhada: "Caixa amassada",
        codigo_rastreio_reverso: "RR-9",
        prioridade: "baixa",
      }),
    );
  });
});

describe("LogisticaReversaFormDialog — estados e botões", () => {
  it("falha ao carregar avisa que não deu para listar clientes e entregas", () => {
    mocks.vinculos = {
      clientes: { isLoading: false, isError: true, data: [] },
      entregas: { isLoading: false, isError: false, data: [] },
    };
    abrir();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Não foi possível carregar clientes/entregas para vincular.",
    );
  });

  it("sem dados carregados as listas só têm a opção sem vínculo", async () => {
    mocks.vinculos = {
      clientes: { isLoading: false, isError: false, data: undefined as never },
      entregas: { isLoading: false, isError: false, data: undefined as never },
    };
    abrir();
    fireEvent.keyDown(screen.getByLabelText("Cliente"), { key: "Enter" });
    await screen.findByRole("option", { name: "Sem cliente" });
    expect(nomesDasOpcoes()).toEqual(["Sem cliente"]);
  });

  it("os botões de prioridade, descrição e rastreio entram no payload", () => {
    const { onSubmit } = abrir();
    preencherMotivo();
    fireEvent.click(screen.getByRole("button", { name: "Alta" }));
    fireEvent.change(screen.getByLabelText("Descrição detalhada"), {
      target: { value: "  Detalhe  " },
    });
    fireEvent.change(screen.getByLabelText("Código de rastreio reverso"), {
      target: { value: "RR-123" },
    });
    fireEvent.click(screen.getByText("Criar Solicitação"));

    expect(onSubmit).toHaveBeenCalledWith({
      motivo: "Produto errado",
      descricao_detalhada: "Detalhe",
      prioridade: "alta",
      codigo_rastreio_reverso: "RR-123",
      cliente_id: null,
      entrega_id: null,
      valor_estorno: null,
    });
  });

  it("prioridade padrão é média e dá para voltar para ela", () => {
    const { onSubmit } = abrir();
    preencherMotivo();
    fireEvent.click(screen.getByRole("button", { name: "Baixa" }));
    fireEvent.click(screen.getByRole("button", { name: "Média" }));
    fireEvent.click(screen.getByText("Criar Solicitação"));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ prioridade: "media" }),
    );
  });

  it("motivo em branco bloqueia o envio e avisa", () => {
    const { onSubmit } = abrir();
    fireEvent.click(screen.getByText("Criar Solicitação"));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(mocks.toastErro).toHaveBeenCalledWith(
      "Informe o motivo da solicitação.",
    );
  });

  it("Cancelar fecha sem enviar", async () => {
    const { onOpenChange, onSubmit } = abrir();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("salvando, o botão de envio fica desabilitado", () => {
    abrir(null, true);
    expect(
      screen.getByRole("button", { name: /Criar Solicitação/ }),
    ).toBeDisabled();
  });
});
