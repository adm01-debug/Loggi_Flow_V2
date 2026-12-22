import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Coleta } from "./types";

// Lançamento do custo real e conflito de versão na troca de status da ficha.
// O encadeamento de versões entre duas escritas: PickupUpdatePayload.test.

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  eqCalls: [] as unknown[][],
  resultado: { error: null, count: 1 } as {
    error: { message: string } | null;
    count: number;
  },
  toast: { success: vi.fn(), error: vi.fn() },
  onStatusChange: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const vazio = () => Promise.resolve({ data: [], error: null });
  const auditLogs = {
    select: () => ({ eq: () => ({ eq: () => ({ order: vazio }) }) }),
  };
  return {
    supabase: {
      from: (tabela: string) =>
        tabela === "coletas"
          ? {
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
                  ) => Promise.resolve(mocks.resultado).then(ok, ko),
                };
                return consulta;
              },
            }
          : auditLogs,
    },
  };
});

vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("@/hooks/logistics/useRuleTriggers", () => ({
  useRuleTriggers: () => ({ onStatusChange: mocks.onStatusChange }),
}));
vi.mock("@/hooks/notifications/useAudioFeedback", () => ({
  useAudioFeedback: () => ({
    playSuccess: vi.fn(),
    playWhoosh: vi.fn(),
    playAction: vi.fn(),
  }),
}));
vi.mock("jspdf", () => ({ jsPDF: class {} }));
vi.mock("jspdf-autotable", () => ({ default: vi.fn() }));
vi.mock("./PickupConference", () => ({ PickupConference: () => null }));
vi.mock("./PickupReceiptUpload", () => ({ PickupReceiptUpload: () => null }));

import { PickupDetailsDialog } from "./PickupDetailsDialog";

const statusConfig = {
  solicitada: { label: "Solicitada", color: "", icon: () => null },
  aguardando_liberacao: { label: "Aguardando", color: "", icon: () => null },
};

const coleta: Coleta = {
  id: "col-1",
  numero_coleta: "COL-1",
  fornecedor_id: null,
  endereco_coleta: "Rua A",
  contato_coleta: null,
  tipo_coleta: "transportadora",
  transportadora_id: null,
  data_prevista_coleta: null,
  data_efetiva_coleta: null,
  qtd_volumes: 1,
  peso_estimado_kg: 1,
  codigo_rastreamento: null,
  status: "aguardando_liberacao",
  observacoes: null,
  created_at: "2026-11-01T00:00:00.000Z",
  version: 5,
  custo_estimado: 40,
};

function abrir(pickup: Coleta = coleta) {
  const onStatusUpdate = vi.fn();
  render(
    <PickupDetailsDialog
      open
      onOpenChange={vi.fn()}
      pickup={pickup}
      statusConfig={statusConfig}
      onStatusUpdate={onStatusUpdate}
    />,
  );
  return { onStatusUpdate };
}

async function abrirCustos() {
  await screen.findByText("COL-1");
  fireEvent.mouseDown(screen.getByRole("tab", { name: /Custos_Fin/ }));
  return screen.findByLabelText("Custo real da coleta em reais");
}

const lancar = async (texto: string) => {
  const campo = await abrirCustos();
  fireEvent.change(campo, { target: { value: texto } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.eqCalls.length = 0;
  mocks.resultado = { error: null, count: 1 };
  mocks.onStatusChange.mockResolvedValue(undefined);
});

describe("PickupDetailsDialog — conflito na troca de status", () => {
  it("zero linhas afetadas avisa o conflito e relê a coleta sem registrar sucesso", async () => {
    mocks.resultado = { error: null, count: 0 };
    const { onStatusUpdate } = abrir();
    fireEvent.click(
      await screen.findByRole("button", { name: /Agendar_Fluxo/ }),
    );

    await waitFor(() => expect(onStatusUpdate).toHaveBeenCalledTimes(1));
    expect(mocks.toast.error).toHaveBeenCalledWith(
      expect.stringContaining("Conflito de versão"),
    );
    expect(mocks.toast.success).not.toHaveBeenCalled();
    expect(mocks.onStatusChange).not.toHaveBeenCalled();
  });
});

describe("PickupDetailsDialog — lançar custo real", () => {
  it("aceita vírgula decimal, arredonda a centavos e grava com o filtro de versão", async () => {
    const { onStatusUpdate } = abrir();
    await lancar("1234,567");

    await waitFor(() => expect(onStatusUpdate).toHaveBeenCalledTimes(1));
    expect(mocks.update).toHaveBeenCalledWith(
      { custo_real: 1234.57 },
      { count: "exact" },
    );
    expect(mocks.eqCalls).toEqual([
      ["id", "col-1"],
      ["version", 5],
    ]);
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "Custo real salvo: R$\u00a01.234,57",
    );
  });

  it("linha sem versão grava sem o filtro de versão", async () => {
    const { onStatusUpdate } = abrir({ ...coleta, version: null });
    await lancar("10");

    await waitFor(() => expect(onStatusUpdate).toHaveBeenCalledTimes(1));
    expect(mocks.eqCalls).toEqual([["id", "col-1"]]);
  });

  it("campo em branco apaga o lançamento (custo_real nulo)", async () => {
    const { onStatusUpdate } = abrir({ ...coleta, custo_real: 55 });
    await lancar("   ");

    await waitFor(() => expect(onStatusUpdate).toHaveBeenCalledTimes(1));
    expect(mocks.update.mock.calls[0][0]).toEqual({ custo_real: null });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "Custo real apagado: a ficha volta a mostrar o estimado.",
    );
  });

  it.each(["abc", "-5"])("valor inválido %s não grava nada", async (texto) => {
    const { onStatusUpdate } = abrir();
    await lancar(texto);

    await waitFor(() => expect(mocks.toast.error).toHaveBeenCalledTimes(1));
    expect(mocks.toast.error).toHaveBeenCalledWith(
      "Informe o custo real em reais, por exemplo 1234,56",
    );
    expect(mocks.update).not.toHaveBeenCalled();
    expect(onStatusUpdate).not.toHaveBeenCalled();
  });

  it("erro do banco avisa e não relê nem confirma", async () => {
    mocks.resultado = { error: { message: "permission denied" }, count: 0 };
    const { onStatusUpdate } = abrir();
    await lancar("10");

    await waitFor(() => expect(mocks.toast.error).toHaveBeenCalledTimes(1));
    expect(String(mocks.toast.error.mock.calls[0][0])).toContain(
      "salvar o custo real",
    );
    expect(mocks.toast.success).not.toHaveBeenCalled();
    expect(onStatusUpdate).not.toHaveBeenCalled();
  });

  it("conflito de versão avisa e relê a coleta", async () => {
    mocks.resultado = { error: null, count: 0 };
    const { onStatusUpdate } = abrir();
    await lancar("10");

    await waitFor(() => expect(onStatusUpdate).toHaveBeenCalledTimes(1));
    expect(mocks.toast.error).toHaveBeenCalledWith(
      expect.stringContaining("Conflito de versão"),
    );
    expect(mocks.toast.success).not.toHaveBeenCalled();
  });

  it("o campo já vem com o custo real gravado", async () => {
    abrir({ ...coleta, custo_real: 77.5 });
    expect(await abrirCustos()).toHaveValue("77.5");
  });
});
