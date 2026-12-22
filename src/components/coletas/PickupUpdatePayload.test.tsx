/* eslint-disable max-lines */
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  fireEvent,
  render as rtlRender,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

// Esc/clique fora (etapa 076) usam o ConfirmProvider.
function render(ui: ReactElement) {
  return rtlRender(<ConfirmProvider>{ui}</ConfirmProvider>);
}
import { useState } from "react";
import { Coleta } from "./types";

// Grupo B — o CORPO do PATCH em `coletas`: PickupDialog espalhava os valores do
// form (levando as relacoes da query e colunas de sistema, PGRST204, nada
// salvava) e PickupDetailsDialog regravava `data_efetiva_coleta` com o valor
// velho em maos. E o SEGUNDO ciclo de escrita da mesma ficha: o travamento
// otimista so serve se o snapshot aberto aprender a versao nova depois de
// gravar — o banco bumpa `version` em toda escrita (trigger
// `tr_increment_coletas_version`), inclusive na que a engine de regras faz
// sozinha (`change_status`), modelado abaixo.

const {
  updateMock,
  eqIdMock,
  eqVersionMock,
  insertMock,
  fromMock,
  toastMock,
  toastSonner,
  onStatusChangeMock,
} = vi.hoisted(() => ({
  updateMock: vi.fn(),
  eqIdMock: vi.fn(),
  eqVersionMock: vi.fn(),
  insertMock: vi.fn(),
  fromMock: vi.fn(),
  toastMock: vi.fn(),
  toastSonner: { success: vi.fn(), error: vi.fn() },
  onStatusChangeMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: fromMock },
}));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: toastMock }),
}));

vi.mock("sonner", () => ({ toast: toastSonner }));

vi.mock("@/hooks/logistics/useRuleTriggers", () => ({
  useRuleTriggers: () => ({ onStatusChange: onStatusChangeMock }),
}));

// A conferência passou a gravar `responsavel_recebimento` com o nome de quem
// recebeu, e para isso usa `useAuth` — que sem provider lança. Aqui o usuário é
// fixo: o alvo deste arquivo continua sendo o corpo do PATCH e a versão.
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    profile: { full_name: "Operador de Teste" },
    user: { email: "operador@exemplo.com" },
  }),
  useAuthOpcional: () => ({
    profile: { full_name: "Operador de Teste" },
    user: { id: "operador-teste", email: "operador@exemplo.com" },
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

// O manifesto em PDF nao e o alvo deste teste; o import e de modulo.
vi.mock("jspdf", () => ({ jsPDF: class {} }));
vi.mock("jspdf-autotable", () => ({ default: vi.fn() }));

import { MENSAGEM_CONFLITO_VERSAO } from "@/lib/conflitoVersao";
import { supabase } from "@/integrations/supabase/client";
import { PickupDialog } from "./PickupDialog";
import { PickupDetailsDialog } from "./PickupDetailsDialog";

const pickup: Coleta = {
  id: "11111111-1111-1111-1111-111111111111",
  numero_coleta: "COL-99",
  fornecedor_id: "11111111-1111-4111-8111-111111111111",
  endereco_coleta: "Rua das Coletas, 100 - Centro, Sao Paulo - SP",
  contato_coleta: null,
  tipo_coleta: "transportadora",
  transportadora_id: "33333333-3333-4333-8333-333333333333",
  data_prevista_coleta: "2026-12-10T00:00:00.000Z",
  data_efetiva_coleta: "2026-12-01T10:00:00.000Z",
  qtd_volumes: 3,
  peso_estimado_kg: 12.5,
  codigo_rastreamento: null,
  status: "solicitada",
  observacoes: "observacao original",
  is_reverse: false,
  is_urgent: false,
  custo_estimado: 40,
  created_at: "2026-11-01T00:00:00.000Z",
  version: 7,
  fornecedores: { razao_social: "Fornecedor Ltda", nome_fantasia: "Fornec" },
  transportadoras: { nome_fantasia: "Transp Node" },
};

/** As unicas colunas que o formulario de edicao de coleta altera. */
const COLUNAS_EDITAVEIS = `custo_estimado data_prevista_coleta endereco_coleta
  fornecedor_id is_reverse is_urgent observacoes peso_estimado_kg
  qtd_volumes status tipo_coleta transportadora_id`
  .split(/\s+/)
  .sort();

/** Banco fake: o UPDATE so casa se o filtro `version` bater com este valor, e
 * toda escrita que casa incrementa, como faz o trigger em `coletas`. */
let versaoNoBanco = 7;

type Resposta = { error: null; count: number };

/** Builder preguicoso: a resposta so sai no `await`, depois de todos os `.eq`
 * (montada adiantada, incrementaria a versao sem saber se o filtro casou). */
const criaConsulta = () => {
  let versaoFiltro: number | undefined;
  const executar = (): Resposta => {
    if (versaoFiltro !== undefined && versaoFiltro !== versaoNoBanco) {
      return { error: null, count: 0 };
    }
    versaoNoBanco += 1;
    return { error: null, count: 1 };
  };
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
    then: (ok: (r: Resposta) => unknown, falha?: (e: unknown) => unknown) =>
      Promise.resolve(executar()).then(ok, falha),
  };
  return consulta;
};

/** Releitura da linha pelo dono do snapshot. */
const leColeta = () => ({
  eq: () => ({
    maybeSingle: () =>
      Promise.resolve({ data: { version: versaoNoBanco }, error: null }),
  }),
});

const dropdowns = {
  select: () => ({
    is: () => ({ limit: () => Promise.resolve({ data: [], error: null }) }),
  }),
};

const auditLogs = {
  select: () => ({
    eq: () => ({
      eq: () => ({ order: () => Promise.resolve({ data: [], error: null }) }),
    }),
  }),
};

const statusConfig = {
  aguardando_liberacao: { label: "Aguardando", color: "", icon: () => null },
  solicitada: { label: "Solicitada", color: "", icon: () => null },
  em_transito: { label: "Em transito", color: "", icon: () => null },
  chegou_expedicao: { label: "Chegou", color: "", icon: () => null },
};

beforeEach(() => {
  vi.clearAllMocks();
  versaoNoBanco = 7;
  updateMock.mockImplementation(() => criaConsulta());
  insertMock.mockResolvedValue({ error: null });
  onStatusChangeMock.mockResolvedValue(undefined);
  fromMock.mockImplementation((tabela: string) => {
    if (tabela === "coletas")
      return { update: updateMock, insert: insertMock, select: leColeta };
    if (tabela === "audit_logs") return auditLogs;
    return dropdowns;
  });
});

const salvar = () =>
  screen.getByRole("button", { name: /AUTORIZAR_ATUALIZAÇÃO/ });

describe("PickupDialog — corpo do update de coleta", () => {
  it("manda somente as colunas que a tela edita", async () => {
    render(
      <PickupDialog
        open
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
        pickup={pickup}
      />,
    );
    fireEvent.click(salvar());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    const corpo = updateMock.mock.calls[0][0] as Record<string, unknown>;

    expect(Object.keys(corpo).sort()).toEqual(COLUNAS_EDITAVEIS);
    // Relacao lida na query nao e coluna: com ela no corpo, PGRST204.
    expect(corpo).not.toHaveProperty("fornecedores");
    expect(corpo).not.toHaveProperty("transportadoras");
    // Coluna de sistema nao pertence ao corpo de um UPDATE de tela.
    expect(corpo).not.toHaveProperty("id");
    expect(corpo).not.toHaveProperty("created_at");
    expect(corpo).not.toHaveProperty("version");
    // Campo de outra tela (trânsito) nao e regravado aqui.
    expect(corpo).not.toHaveProperty("data_efetiva_coleta");

    expect(corpo).not.toHaveProperty("numero_coleta");
    expect(corpo.qtd_volumes).toBe(3);
    expect(corpo.peso_estimado_kg).toBe(12.5);
  });

  it("conserva o travamento otimista: contagem exata e filtro pela versão lida", async () => {
    render(
      <PickupDialog
        open
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
        pickup={pickup}
      />,
    );
    fireEvent.click(salvar());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0][1]).toEqual({ count: "exact" });
    expect(eqIdMock).toHaveBeenCalledWith("id", pickup.id);
    expect(eqVersionMock).toHaveBeenCalledWith("version", 7);
  });

  it("coleta sem versão (linha antiga) salva sem o filtro de versão", async () => {
    render(
      <PickupDialog
        open
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
        pickup={{ ...pickup, version: null }}
      />,
    );
    fireEvent.click(salvar());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(eqVersionMock).not.toHaveBeenCalled();
    expect(Object.keys(updateMock.mock.calls[0][0] as object).sort()).toEqual(
      COLUNAS_EDITAVEIS,
    );
  });
});

describe("PickupDetailsDialog — corpo da troca de status", () => {
  const detalhes = (p: Coleta) => (
    <PickupDetailsDialog
      open
      onOpenChange={vi.fn()}
      pickup={p}
      statusConfig={statusConfig}
      onStatusUpdate={vi.fn()}
    />
  );

  it("status que não é em_transito manda só o status, sem regravar data_efetiva_coleta", async () => {
    render(detalhes({ ...pickup, status: "aguardando_liberacao" }));
    fireEvent.click(screen.getByRole("button", { name: /Agendar_Fluxo/ }));

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0][0]).toEqual({ status: "solicitada" });
    expect(updateMock.mock.calls[0][1]).toEqual({ count: "exact" });
    expect(eqVersionMock).toHaveBeenCalledWith("version", 7);
  });

  it("em_transito é o único caso que grava data_efetiva_coleta", async () => {
    render(detalhes(pickup));
    fireEvent.click(screen.getByRole("button", { name: /Iniciar Trânsito/ }));

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    const corpo = updateMock.mock.calls[0][0] as Record<string, unknown>;
    expect(corpo.status).toBe("em_transito");
    expect(typeof corpo.data_efetiva_coleta).toBe("string");
    expect(corpo.data_efetiva_coleta).not.toBe(pickup.data_efetiva_coleta);
  });

  it("conflito de versão (zero linha afetada) avisa e não dá o salvamento como feito", async () => {
    versaoNoBanco = 99; // outra sessão gravou depois que esta tela leu
    render(detalhes(pickup));
    fireEvent.click(screen.getByRole("button", { name: /Iniciar Trânsito/ }));

    await waitFor(() => expect(toastSonner.error).toHaveBeenCalledTimes(1));
    expect(toastSonner.success).not.toHaveBeenCalled();
    expect(onStatusChangeMock).not.toHaveBeenCalled();
  });
});

/** Dono do snapshot, no papel de Coletas.tsx: guarda a coleta aberta e, a cada
 * aviso de gravação, relê a linha e troca o snapshot — é por isto que o diálogo
 * espera antes de liberar a escrita seguinte. Lá a releitura é o `refetch` da
 * lista, aqui um `select`; o efeito é o mesmo. */
function PaiComSnapshot({ inicial }: { inicial: Coleta }) {
  const [aberta, setAberta] = useState(inicial);
  const recarregar = async () => {
    const { data } = await supabase
      .from("coletas")
      .select("version")
      .eq("id", inicial.id)
      .maybeSingle();
    setAberta((atual) => ({ ...atual, version: data?.version ?? null }));
  };
  return (
    <PickupDetailsDialog
      open
      onOpenChange={vi.fn()}
      pickup={aberta}
      statusConfig={statusConfig}
      onStatusUpdate={recarregar}
    />
  );
}

describe("segunda escrita na mesma ficha (sem ninguém mais mexendo)", () => {
  // A engine grava na mesma linha sem filtro quando a regra tem ação
  // `change_status` (useBusinessRuleEngine.tsx) e o trigger bumpa a versão
  // outra vez: por isso a releitura do snapshot vem DEPOIS dela.
  const regraQueGrava = () =>
    onStatusChangeMock.mockImplementation(async () => {
      versaoNoBanco += 1;
    });

  /** Abre a aba Conferência (sempre visível, sem gate de status: é o clique
   * seguinte natural depois da chegada) e finaliza sem divergência. Radix troca
   * de aba no mousedown, não no click. */
  const conferir = async () => {
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Conferência/ }));
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Pular para Entrada Manual Blindada/,
      }),
    );
    fireEvent.change(await screen.findByPlaceholderText("00"), {
      target: { value: "3" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), {
      target: { value: "12.5" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /FINALIZAR_CONFERÊNCIA_BLINDADA/ }),
    );
  };

  it("dois cliques de status seguidos: o segundo grava, não acusa conflito", async () => {
    regraQueGrava();
    render(
      <PaiComSnapshot
        inicial={{ ...pickup, status: "aguardando_liberacao" }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Agendar_Fluxo/ }));
    await waitFor(() => expect(toastSonner.success).toHaveBeenCalledTimes(1));
    expect(eqVersionMock).toHaveBeenNthCalledWith(1, "version", 7);

    fireEvent.click(screen.getByRole("button", { name: /Agendar_Fluxo/ }));
    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(2));

    // 7 -> tela (8) -> regra (9): a 2ª escrita sai com 9, não com 7 nem 8.
    expect(eqVersionMock).toHaveBeenNthCalledWith(2, "version", 9);
    expect(toastSonner.error).not.toHaveBeenCalled();
    expect(toastSonner.success).toHaveBeenCalledTimes(2);
  });

  it("registrar chegada e conferir em seguida: a conferência grava", async () => {
    regraQueGrava();
    render(<PaiComSnapshot inicial={{ ...pickup, status: "em_transito" }} />);

    fireEvent.click(screen.getByRole("button", { name: /Registrar/ }));
    await waitFor(() => expect(toastSonner.success).toHaveBeenCalledTimes(1));

    await conferir();

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(2));
    expect(eqVersionMock).toHaveBeenNthCalledWith(2, "version", 9);
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Conferência Blindada OK" }),
    );
    expect(toastMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: "Erro na conferência" }),
    );
  });

  it("mudança de OUTRA sessão ainda barra a conferência (o travamento não foi desligado)", async () => {
    render(<PaiComSnapshot inicial={{ ...pickup, status: "em_transito" }} />);
    // Ninguém clicou em status: a linha mudou fora desta tela e o snapshot
    // (version 7) é mesmo velho.
    versaoNoBanco = 42;

    await conferir();

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Erro na conferência",
          description: MENSAGEM_CONFLITO_VERSAO,
        }),
      ),
    );
    expect(onStatusChangeMock).not.toHaveBeenCalled();
  });
});
