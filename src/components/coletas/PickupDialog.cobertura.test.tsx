import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render as rtlRender,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import type { Coleta } from "./types";

// Selects, listas de apoio, guarda de descarte e erros de gravação do formulário
// de coleta. Criação/alternadores: PickupDialog.test; corpo do update:
// PickupUpdatePayload.test.

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  update: vi.fn(),
  eqCalls: [] as unknown[][],
  resultadoUpdate: { error: null, count: 1 } as {
    error: { message: string } | null;
    count: number;
  },
  fornecedores: [] as unknown[],
  transportadoras: [] as unknown[],
  consultasApoio: [] as { tabela: string; args: unknown[] }[],
  toast: vi.fn(),
  onStatusChange: vi.fn(),
}));

// Etapa 091: duplo de auth (o rascunho da coleta le o usuario logado).
vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => ({ user: { id: "u-teste" } }) }));
vi.mock("@/integrations/supabase/client", () => {
  const apoio = (tabela: string, dados: () => unknown[]) => ({
    select: (...sel: unknown[]) => ({
      is: (...is: unknown[]) => ({
        limit: (n: number) => {
          mocks.consultasApoio.push({ tabela, args: [sel, is, n] });
          return Promise.resolve({ data: dados(), error: null });
        },
      }),
    }),
  });
  return {
    supabase: {
      from: (tabela: string) => {
        if (tabela === "coletas") {
          return {
            insert: mocks.insert,
            update: (...args: unknown[]) => {
              mocks.update(...args);
              const consulta = {
                eq: (...eq: unknown[]) => {
                  mocks.eqCalls.push(eq);
                  return consulta;
                },
                then: (
                  ok: (v: unknown) => unknown,
                  ko?: (e: unknown) => unknown,
                ) => Promise.resolve(mocks.resultadoUpdate).then(ok, ko),
              };
              return consulta;
            },
          };
        }
        return apoio(tabela, () =>
          tabela === "fornecedores"
            ? mocks.fornecedores
            : mocks.transportadoras,
        );
      },
    },
  };
});

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock("@/hooks/logistics/useRuleTriggers", () => ({
  useRuleTriggers: () => ({ onStatusChange: mocks.onStatusChange }),
}));

import { PickupDialog } from "./PickupDialog";

function render(ui: ReactElement) {
  return rtlRender(<ConfirmProvider>{ui}</ConfirmProvider>);
}

const props = () => ({
  open: true,
  onOpenChange: vi.fn(),
  onSuccess: vi.fn(),
});

const coleta: Coleta = {
  id: "col-1",
  numero_coleta: "COL-2026-0007",
  fornecedor_id: "f1",
  endereco_coleta: "Rua Velha, 1",
  contato_coleta: null,
  tipo_coleta: "transportadora",
  transportadora_id: "t1",
  data_prevista_coleta: "2026-12-10T12:00:00.000Z",
  data_efetiva_coleta: null,
  qtd_volumes: 2,
  peso_estimado_kg: 5,
  codigo_rastreamento: null,
  status: "solicitada",
  observacoes: "obs",
  is_reverse: false,
  is_urgent: false,
  custo_estimado: 10,
  created_at: "2026-11-01T00:00:00.000Z",
  version: 4,
};

/** Abre o Radix Select pelo teclado e clica na opção (jsdom não tem ponteiro real). */
async function escolher(trigger: HTMLElement, opcao: string | RegExp) {
  fireEvent.keyDown(trigger, { key: "Enter" });
  fireEvent.click(await screen.findByRole("option", { name: opcao }));
}

const triggerDe = (rotulo: string) =>
  screen.getByText(rotulo).closest("div")!.querySelector("button")!;

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.eqCalls.length = 0;
  mocks.consultasApoio.length = 0;
  mocks.resultadoUpdate = { error: null, count: 1 };
  mocks.insert.mockResolvedValue({ error: null });
  mocks.onStatusChange.mockResolvedValue(undefined);
  mocks.fornecedores = [
    { id: "f1", nome_fantasia: "Fornec Um", razao_social: "Fornecedor 1 SA" },
    { id: "f2", nome_fantasia: null, razao_social: "Só Razão Ltda" },
  ];
  mocks.transportadoras = [
    { id: "t1", nome_fantasia: "Transp Alfa" },
    { id: "t2", nome_fantasia: "Transp Beta" },
  ];
});

const preencherEndereco = () =>
  fireEvent.change(screen.getByLabelText("Endereço de Origem"), {
    target: { value: "Rua Nova, 50" },
  });

describe("PickupDialog — listas de apoio e selects", () => {
  it("ao abrir busca fornecedores e transportadoras ativos com limite", async () => {
    render(<PickupDialog {...props()} />);
    await waitFor(() => expect(mocks.consultasApoio).toHaveLength(2));

    expect(mocks.consultasApoio).toContainEqual({
      tabela: "fornecedores",
      args: [["id, nome_fantasia, razao_social"], ["deleted_at", null], 500],
    });
    expect(mocks.consultasApoio).toContainEqual({
      tabela: "transportadoras",
      args: [["id, nome_fantasia"], ["deleted_at", null], 200],
    });
  });

  it("fechado não consulta nada", async () => {
    render(<PickupDialog {...props()} open={false} />);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mocks.consultasApoio).toHaveLength(0);
  });

  it("escolher fornecedor, transportadora e status vai para o insert", async () => {
    const p = props();
    render(<PickupDialog {...p} />);
    await waitFor(() => expect(mocks.consultasApoio).toHaveLength(2));

    await escolher(triggerDe("Fornecedor_Target"), "Só Razão Ltda");
    await escolher(triggerDe("Transportadora_Node"), "Transp Beta");
    await escolher(triggerDe("Status Inicial"), "Solicitada_Queue");
    preencherEndereco();
    fireEvent.click(
      screen.getByRole("button", { name: /INJETAR_COLETA_REDE/ }),
    );

    await waitFor(() => expect(mocks.insert).toHaveBeenCalledTimes(1));
    expect(mocks.insert.mock.calls[0][0]).toMatchObject({
      fornecedor_id: "f2",
      transportadora_id: "t2",
      status: "solicitada",
      endereco_coleta: "Rua Nova, 50",
      numero_coleta: null,
    });
  });

  it("o fornecedor aparece pelo nome fantasia, ou pela razão social sem ele", async () => {
    render(<PickupDialog {...props()} />);
    await waitFor(() => expect(mocks.consultasApoio).toHaveLength(2));
    fireEvent.keyDown(triggerDe("Fornecedor_Target"), { key: "Enter" });
    expect(
      await screen.findByRole("option", { name: "Fornec Um" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Só Razão Ltda" }),
    ).toBeInTheDocument();
  });

  it("tipo Lalamove esconde a transportadora e some do payload", async () => {
    render(<PickupDialog {...props()} />);
    await waitFor(() => expect(mocks.consultasApoio).toHaveLength(2));
    expect(screen.getByText("Transportadora_Node")).toBeInTheDocument();

    await escolher(
      triggerDe("Protocolo de Transporte"),
      /Lalamove \(Uber_Carga\)/,
    );
    await waitFor(() =>
      expect(screen.queryByText("Transportadora_Node")).toBeNull(),
    );

    preencherEndereco();
    fireEvent.click(
      screen.getByRole("button", { name: /INJETAR_COLETA_REDE/ }),
    );
    await waitFor(() => expect(mocks.insert).toHaveBeenCalledTimes(1));
    expect(mocks.insert.mock.calls[0][0]).toMatchObject({
      tipo_coleta: "lalamove",
    });
  });
});

describe("PickupDialog — edição", () => {
  const salvar = () =>
    screen.getByRole("button", { name: /AUTORIZAR_ATUALIZAÇÃO/ });

  it("preenche o formulário com a coleta e atualiza com o status disparando regras", async () => {
    const p = props();
    render(<PickupDialog {...p} pickup={coleta} />);
    expect(screen.getByText("Editar Protocolo")).toBeInTheDocument();
    expect(screen.getByLabelText("Manifesto_ID")).toHaveValue("COL-2026-0007");
    expect(screen.getByLabelText("Manifesto_ID")).not.toHaveAttribute(
      "readOnly",
    );
    expect(screen.getByLabelText("Endereço de Origem")).toHaveValue(
      "Rua Velha, 1",
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Data_SLA")).toHaveValue("2026-12-10"),
    );

    fireEvent.click(salvar());

    await waitFor(() => expect(p.onSuccess).toHaveBeenCalledTimes(1));
    expect(mocks.eqCalls).toEqual([
      ["id", "col-1"],
      ["version", 4],
    ]);
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.onStatusChange).toHaveBeenCalledWith(
      "coleta",
      "col-1",
      expect.objectContaining({ status: "solicitada", qtd_volumes: 2 }),
    );
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Injeção Atualizada" }),
    );
    expect(p.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("coleta reversa regrava a observação com o prefixo e mantém a marca", async () => {
    const p = props();
    render(<PickupDialog {...p} pickup={{ ...coleta, is_reverse: true }} />);
    fireEvent.click(salvar());

    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1));
    expect(mocks.update.mock.calls[0][0]).toMatchObject({
      is_reverse: true,
      observacoes: "[LOGÍSTICA_REVERSA] obs",
    });
  });

  it.each([
    [
      "já prefixada não duplica o prefixo",
      "[LOGÍSTICA_REVERSA] obs",
      "[LOGÍSTICA_REVERSA] obs",
    ],
    ["nula não grava o texto 'null'", null, "[LOGÍSTICA_REVERSA]"],
    ["vazia fica só com o prefixo", "", "[LOGÍSTICA_REVERSA]"],
  ])("coleta reversa com observação %s", async (_caso, obs, esperado) => {
    render(
      <PickupDialog
        {...props()}
        pickup={{ ...coleta, is_reverse: true, observacoes: obs }}
      />,
    );
    fireEvent.click(salvar());

    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1));
    expect(mocks.update.mock.calls[0][0].observacoes).toBe(esperado);
  });

  it("zero linhas afetadas é conflito: avisa, não notifica a tela nem dispara regras", async () => {
    mocks.resultadoUpdate = { error: null, count: 0 };
    const p = props();
    render(<PickupDialog {...p} pickup={coleta} />);
    fireEvent.click(salvar());

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          variant: "destructive",
          description: expect.stringContaining("Conflito de versão"),
        }),
      ),
    );
    expect(p.onSuccess).not.toHaveBeenCalled();
    expect(mocks.onStatusChange).not.toHaveBeenCalled();
    expect(p.onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("erro do banco na edição mostra o motivo e mantém o diálogo aberto", async () => {
    mocks.resultadoUpdate = { error: { message: "violates check" }, count: 0 };
    const p = props();
    render(<PickupDialog {...p} pickup={coleta} />);
    fireEvent.click(salvar());

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Falha Crítica_NODE",
          description: "violates check",
        }),
      ),
    );
    expect(p.onSuccess).not.toHaveBeenCalled();
    expect(mocks.onStatusChange).not.toHaveBeenCalled();
  });
});

describe("PickupDialog — alternadores na edição", () => {
  it("Inbound desliga a reversa (sem prefixo) e Urgente liga e desliga", async () => {
    render(
      <PickupDialog
        {...props()}
        pickup={{ ...coleta, is_reverse: true, is_urgent: true }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Inbound/ }));
    // Urgente começa ligado: um clique desliga
    fireEvent.click(screen.getByRole("button", { name: /Urgente/ }));
    fireEvent.click(
      screen.getByRole("button", { name: /AUTORIZAR_ATUALIZAÇÃO/ }),
    );

    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1));
    expect(mocks.update.mock.calls[0][0]).toMatchObject({
      is_reverse: false,
      is_urgent: false,
      observacoes: "obs",
    });
  });

  it("CANCELAR_LOG fecha sem gravar", () => {
    const p = props();
    render(<PickupDialog {...p} pickup={coleta} />);
    fireEvent.click(screen.getByRole("button", { name: /CANCELAR_LOG/ }));
    expect(p.onOpenChange).toHaveBeenCalledWith(false);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});

describe("PickupDialog — descartar o que foi digitado", () => {
  it("Esc com formulário alterado pede confirmação e só fecha ao descartar", async () => {
    const p = props();
    render(<PickupDialog {...p} />);
    preencherEndereco();

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(
      await screen.findByText("Descartar o que foi digitado?"),
    ).toBeInTheDocument();
    expect(p.onOpenChange).not.toHaveBeenCalled();

    fireEvent.click(await screen.findByRole("button", { name: "Descartar" }));
    await waitFor(() => expect(p.onOpenChange).toHaveBeenCalledWith(false));
  });

  it("Esc com formulário intacto fecha sem perguntar", async () => {
    const p = props();
    render(<PickupDialog {...p} />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    await waitFor(() => expect(p.onOpenChange).toHaveBeenCalledWith(false));
    expect(screen.queryByText("Descartar o que foi digitado?")).toBeNull();
  });
});

describe("PickupDialog — rascunho de coleta (etapa 091)", () => {
  const chave = "logiflow:rascunho:coleta-nova:anonimo";

  beforeEach(() => {
    localStorage.clear();
  });

  const guardarRascunho = () => {
    localStorage.setItem(
      chave,
      JSON.stringify({
        dados: {
          fornecedor_id: "f1",
          endereco_coleta: "Rua do Rascunho, 77",
          tipo_coleta: "transportadora",
          transportadora_id: "",
          data_prevista_coleta: "2026-12-20",
          qtd_volumes: 3,
          peso_estimado_kg: 12,
          observacoes: "",
          custo_estimado: 0,
          is_reverse: false,
          is_urgent: false,
        },
        atualizadoEm: new Date().toISOString(),
      }),
    );
  };

  it("oferece a retomada e só preenche o formulário depois da escolha", async () => {
    guardarRascunho();
    render(<PickupDialog {...props()} />);

    expect(await screen.findByText("Coleta começada")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Rua do Rascunho, 77")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: /Continuar de onde parei/i }),
    );
    await waitFor(() =>
      expect(screen.getByDisplayValue("Rua do Rascunho, 77")).toBeInTheDocument(),
    );
  });

  it("começar do zero apaga o rascunho e mantém o formulário limpo", async () => {
    guardarRascunho();
    render(<PickupDialog {...props()} />);

    fireEvent.click(
      await screen.findByRole("button", { name: /Começar do zero/i }),
    );

    await waitFor(() => expect(localStorage.getItem(chave)).toBeNull());
    expect(screen.queryByDisplayValue("Rua do Rascunho, 77")).toBeNull();
  });
});
