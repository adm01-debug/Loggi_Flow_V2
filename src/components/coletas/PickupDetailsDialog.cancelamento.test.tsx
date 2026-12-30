import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Coleta } from "./types";

// E365: cancelar coleta pela ficha. Exige motivo e manda `cancelada` + o motivo
// numa unica escrita, com o filtro de versao de sempre.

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
  cancelada: { label: "Cancelada", color: "", icon: () => null },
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
  status: "solicitada",
  observacoes: null,
  created_at: "2026-11-01T00:00:00.000Z",
  version: 7,
  custo_estimado: 40,
};

function abrir() {
  const onStatusUpdate = vi.fn();
  render(
    <PickupDetailsDialog
      open
      onOpenChange={vi.fn()}
      pickup={coleta}
      statusConfig={statusConfig}
      onStatusUpdate={onStatusUpdate}
    />,
  );
  return { onStatusUpdate };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.eqCalls.length = 0;
  mocks.resultado = { error: null, count: 1 };
  mocks.onStatusChange.mockResolvedValue(undefined);
});

describe("E365 — cancelamento de coleta", () => {
  it("grava cancelada com o motivo e o filtro de versao", async () => {
    vi.spyOn(window, "prompt").mockReturnValue("Fornecedor sem estoque");
    const { onStatusUpdate } = abrir();

    fireEvent.click(await screen.findByRole("button", { name: /Cancelar Coleta/ }));

    await waitFor(() => expect(onStatusUpdate).toHaveBeenCalledTimes(1));
    expect(mocks.update).toHaveBeenCalledWith(
      { status: "cancelada", motivo_cancelamento: "Fornecedor sem estoque" },
      { count: "exact" },
    );
    expect(mocks.eqCalls).toEqual([
      ["id", "col-1"],
      ["version", 7],
    ]);
  });

  it("motivo vazio recusa o cancelamento e nao escreve nada", async () => {
    vi.spyOn(window, "prompt").mockReturnValue("   ");
    const { onStatusUpdate } = abrir();

    fireEvent.click(await screen.findByRole("button", { name: /Cancelar Coleta/ }));

    await waitFor(() =>
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "Informe o motivo do cancelamento.",
      ),
    );
    expect(mocks.update).not.toHaveBeenCalled();
    expect(onStatusUpdate).not.toHaveBeenCalled();
  });

  it("desistir do prompt nao muda o status", async () => {
    vi.spyOn(window, "prompt").mockReturnValue(null);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: /Cancelar Coleta/ }));

    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.toast.error).not.toHaveBeenCalled();
  });
});