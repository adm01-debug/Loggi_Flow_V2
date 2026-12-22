import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Coleta } from "./types";

// `coletas.custo_real` era exibido na aba Custos_Fin desta ficha e nenhuma tela
// gravava: o campo ficava vazio para sempre e nao havia como comparar o frete
// orcado (`custo_estimado`) com o pago. Aqui o alvo e o corpo do UPDATE, o
// travamento otimista e o que a tela faz com entrada invalida.

const { updateMock, eqIdMock, eqVersionMock, toastSonner, onStatusUpdateMock } =
  vi.hoisted(() => ({
    updateMock: vi.fn(),
    eqIdMock: vi.fn(),
    eqVersionMock: vi.fn(),
    toastSonner: { success: vi.fn(), error: vi.fn() },
    onStatusUpdateMock: vi.fn(),
  }));

vi.mock("@/integrations/supabase/client", () => {
  const vazio = () => Promise.resolve({ data: [], error: null });
  const ordenado = { order: vazio };
  const porTabela = { eq: () => ({ eq: () => ordenado }) };
  const auditLogs = { select: () => porTabela };
  return {
    supabase: {
      from: (tabela: string) =>
        tabela === "coletas" ? { update: updateMock } : auditLogs,
    },
  };
});

vi.mock("sonner", () => ({ toast: toastSonner }));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/hooks/logistics/useRuleTriggers", () => ({
  useRuleTriggers: () => ({ onStatusChange: vi.fn() }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    profile: { full_name: "Operador de Teste" },
    user: { email: "operador@exemplo.com" },
  }),
}));

vi.mock("@/hooks/notifications/useAudioFeedback", () => ({
  useAudioFeedback: () => ({
    playSuccess: vi.fn(),
    playError: vi.fn(),
    playWhoosh: vi.fn(),
    playAction: vi.fn(),
  }),
}));

vi.mock("jspdf", () => ({ jsPDF: class {} }));
vi.mock("jspdf-autotable", () => ({ default: vi.fn() }));

import { MENSAGEM_CONFLITO_VERSAO } from "@/lib/conflitoVersao";
import { PickupDetailsDialog } from "./PickupDetailsDialog";

const pickup: Coleta = {
  id: "11111111-1111-1111-1111-111111111111",
  numero_coleta: "COL-77",
  fornecedor_id: "f1",
  endereco_coleta: "Rua das Coletas, 100",
  contato_coleta: null,
  tipo_coleta: "transportadora",
  transportadora_id: "t1",
  data_prevista_coleta: "2026-12-10T00:00:00.000Z",
  data_efetiva_coleta: null,
  qtd_volumes: 2,
  peso_estimado_kg: 10,
  codigo_rastreamento: null,
  status: "solicitada",
  observacoes: null,
  is_reverse: false,
  is_urgent: false,
  custo_estimado: 40,
  created_at: "2026-11-01T00:00:00.000Z",
  version: 7,
  fornecedores: { razao_social: "Fornecedor Ltda", nome_fantasia: "Fornec" },
  transportadoras: { nome_fantasia: "Transp Node" },
};

const statusConfig = {
  solicitada: { label: "Solicitada", color: "", icon: () => null },
  em_transito: { label: "Em transito", color: "", icon: () => null },
};

/** Banco fake: o UPDATE so casa quando o filtro `version` bate. */
let versaoNoBanco = 7;

const criaConsulta = () => {
  let versaoFiltro: number | undefined;
  const consulta = {
    eq: (coluna: string, valor: unknown) => {
      if (coluna === "version") {
        versaoFiltro = valor as number;
        eqVersionMock(coluna, valor);
      } else {
        eqIdMock(coluna, valor);
      }
      return consulta;
    },
    then: (ok: (r: { error: null; count: number }) => unknown) =>
      Promise.resolve({
        error: null as null,
        count:
          versaoFiltro !== undefined && versaoFiltro !== versaoNoBanco ? 0 : 1,
      }).then(ok),
  };
  return consulta;
};

function abrirCustos(coleta: Coleta = pickup) {
  render(
    <PickupDetailsDialog
      open
      onOpenChange={vi.fn()}
      pickup={coleta}
      statusConfig={statusConfig}
      onStatusUpdate={onStatusUpdateMock}
    />,
  );
  // O gatilho de aba do Radix ativa no mouseDown/focus, nao no click.
  const aba = screen.getByRole("tab", { name: /Custos_Fin/i });
  fireEvent.mouseDown(aba);
  fireEvent.focus(aba);
}

const campo = () =>
  screen.getByLabelText("Custo real da coleta em reais") as HTMLInputElement;
const salvar = () => screen.getByRole("button", { name: /^Salvar$/ });

describe("PickupDetailsDialog — lançamento do custo real", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    versaoNoBanco = 7;
    updateMock.mockImplementation(() => criaConsulta());
    onStatusUpdateMock.mockResolvedValue(undefined);
  });

  it("grava o valor digitado, aceitando vírgula, com filtro de versão", async () => {
    abrirCustos();
    fireEvent.change(campo(), { target: { value: "1234,56" } });
    fireEvent.click(salvar());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0][0]).toEqual({ custo_real: 1234.56 });
    expect(updateMock.mock.calls[0][1]).toEqual({ count: "exact" });
    expect(eqIdMock).toHaveBeenCalledWith("id", pickup.id);
    expect(eqVersionMock).toHaveBeenCalledWith("version", 7);
    await waitFor(() =>
      expect(toastSonner.success).toHaveBeenCalledWith(
        "Custo real salvo: R$\u00a01.234,56",
      ),
    );
    expect(onStatusUpdateMock).toHaveBeenCalled();
  });

  it("mostra o valor já gravado e o campo em branco apaga o lançamento", async () => {
    abrirCustos({ ...pickup, custo_real: 88.5 });
    expect(campo().value).toBe("88.5");

    fireEvent.change(campo(), { target: { value: "" } });
    fireEvent.click(salvar());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0][0]).toEqual({ custo_real: null });
    await waitFor(() =>
      expect(toastSonner.success).toHaveBeenCalledWith(
        "Custo real apagado: a ficha volta a mostrar o estimado.",
      ),
    );
  });

  it("recusa valor negativo sem chamar o banco", async () => {
    abrirCustos();
    fireEvent.change(campo(), { target: { value: "-5" } });
    fireEvent.click(salvar());

    await waitFor(() =>
      expect(toastSonner.error).toHaveBeenCalledWith(
        "Informe o custo real em reais, por exemplo 1234,56",
      ),
    );
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("outra sessão gravou antes: avisa e relê em vez de sobrescrever", async () => {
    versaoNoBanco = 9;
    abrirCustos();
    fireEvent.change(campo(), { target: { value: "10" } });
    fireEvent.click(salvar());

    await waitFor(() =>
      expect(toastSonner.error).toHaveBeenCalledWith(MENSAGEM_CONFLITO_VERSAO),
    );
    expect(toastSonner.success).not.toHaveBeenCalled();
    expect(onStatusUpdateMock).toHaveBeenCalled();
  });
});
