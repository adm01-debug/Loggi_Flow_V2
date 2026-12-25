import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Coleta } from "./types";
import { withQuery } from "@/test/renderWithQuery";

// A aba Timeline passou a ler `coletas_eventos` pelo TanStack Query
// (TrilhaDaColeta), entao a ficha so monta sob um QueryClientProvider.

// Abas, custos e timeline da ficha de coleta (o resto: PickupDetailsDialog.cobertura).

const mocks = vi.hoisted(() => ({
  timeline: { data: [] as unknown, error: null as unknown },
  update: vi.fn(),
  resultadoUpdate: { error: null, count: 1 } as {
    error: { message: string } | null;
    count: number;
  },
  toast: { success: vi.fn(), error: vi.fn() },
  onStatusChange: vi.fn(),
  playSuccess: vi.fn(),
  playWhoosh: vi.fn(),
  playAction: vi.fn(),
  pdf: {
    save: vi.fn(),
    text: vi.fn(),
    autoTable: vi.fn(),
  },
}));

vi.mock("@/integrations/supabase/client", () => {
  const auditLogs = {
    select: () => ({
      eq: () => ({
        eq: () => ({ order: () => Promise.resolve(mocks.timeline) }),
      }),
    }),
  };
  return {
    supabase: {
      from: (tabela: string) =>
        tabela === "coletas"
          ? {
              update: (...args: unknown[]) => {
                mocks.update(...args);
                const consulta = {
                  eq: () => consulta,
                  then: (
                    ok: (v: unknown) => unknown,
                    ko?: (e: unknown) => unknown,
                  ) => Promise.resolve(mocks.resultadoUpdate).then(ok, ko),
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
    playSuccess: mocks.playSuccess,
    playWhoosh: mocks.playWhoosh,
    playAction: mocks.playAction,
  }),
}));

vi.mock("jspdf", () => ({
  jsPDF: class {
    lastAutoTable = { finalY: 100 };
    setFillColor = vi.fn();
    rect = vi.fn();
    setTextColor = vi.fn();
    setFontSize = vi.fn();
    text = mocks.pdf.text;
    save = mocks.pdf.save;
  },
}));
vi.mock("jspdf-autotable", () => ({ default: mocks.pdf.autoTable }));

// Subcomponentes com tela e testes próprios: aqui só expõem seus callbacks.
vi.mock("./PickupConference", () => ({
  PickupConference: ({ onSuccess }: { onSuccess: () => void }) => (
    <button onClick={onSuccess}>conferencia-ok</button>
  ),
}));
vi.mock("./PickupReceiptUpload", () => ({
  PickupReceiptUpload: ({
    coletaId,
    onUploadSuccess,
  }: {
    coletaId: string;
    onUploadSuccess: () => void;
  }) => <button onClick={onUploadSuccess}>upload-{coletaId}</button>,
}));
vi.mock("@/components/rodonaves/RTEPickupActions", () => ({
  RTEPickupActions: ({
    coletaId,
    onActionComplete,
  }: {
    coletaId: string;
    onActionComplete: () => void;
  }) => <button onClick={onActionComplete}>rte-{coletaId}</button>,
}));

import { PickupDetailsDialog } from "./PickupDetailsDialog";

const statusConfig = {
  aguardando_liberacao: { label: "Aguardando", color: "", icon: () => null },
  solicitada: { label: "Solicitada", color: "", icon: () => null },
  em_transito: { label: "Em transito", color: "", icon: () => null },
  chegou_expedicao: { label: "Chegou", color: "", icon: () => null },
  divergencia: { label: "Divergencia", color: "", icon: () => null },
};

const base: Coleta = {
  id: "abcdef12-0000-0000-0000-000000000000",
  numero_coleta: "COL-2026-0001",
  fornecedor_id: "f1",
  endereco_coleta: "Rua das Coletas, 100",
  contato_coleta: null,
  tipo_coleta: "transportadora",
  transportadora_id: "t1",
  data_prevista_coleta: "2026-12-10T12:00:00.000Z",
  data_efetiva_coleta: null,
  qtd_volumes: 4,
  peso_estimado_kg: 12.5,
  codigo_rastreamento: null,
  status: "solicitada",
  observacoes: "Frágil",
  created_at: "2026-11-01T00:00:00.000Z",
  version: 3,
  fornecedores: { razao_social: "Fornecedor Ltda", nome_fantasia: "Fornec" },
  transportadoras: { nome_fantasia: "Transp Node" },
};

function abrir(
  pickup: Coleta | null = base,
  extras: Partial<{
    onOpenChange: () => void;
    onStatusUpdate: () => void;
    onEdit: (p: Coleta) => void;
  }> = {},
) {
  const props = {
    onOpenChange: vi.fn(),
    onStatusUpdate: vi.fn(),
    ...extras,
  };
  const view = render(
    <PickupDetailsDialog
      open
      pickup={pickup}
      statusConfig={statusConfig}
      {...props}
    />,
    { wrapper: withQuery() },
  );
  return { ...props, ...view };
}

const irParaAba = (nome: RegExp) =>
  fireEvent.mouseDown(screen.getByRole("tab", { name: nome }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.timeline = { data: [], error: null };
  mocks.resultadoUpdate = { error: null, count: 1 };
  mocks.onStatusChange.mockResolvedValue(undefined);
});

describe("PickupDetailsDialog — abas", () => {
  it("conferência concluída relê a coleta e volta para os detalhes", async () => {
    const { onStatusUpdate } = abrir({ ...base, status: "chegou_expedicao" });
    await screen.findByText("COL-2026-0001");
    irParaAba(/Conferência/);
    fireEvent.click(
      await screen.findByRole("button", { name: "conferencia-ok" }),
    );
    await waitFor(() => expect(onStatusUpdate).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Origem_Node")).toBeInTheDocument();
  });

  it("o upload do comprovante recebe a coleta e relê ao terminar", async () => {
    const { onStatusUpdate } = abrir();
    await screen.findByText("COL-2026-0001");
    irParaAba(/Conferência/);
    fireEvent.click(
      await screen.findByRole("button", { name: `upload-${base.id}` }),
    );
    expect(onStatusUpdate).toHaveBeenCalledTimes(1);
  });

  it("aba RTE só existe para transportadora Rodonaves", async () => {
    const { unmount } = abrir();
    await screen.findByText("COL-2026-0001");
    expect(screen.queryByRole("tab", { name: "RTE" })).toBeNull();
    unmount();

    const { onStatusUpdate } = abrir({
      ...base,
      transportadoras: { nome_fantasia: "Rodonaves Transportes" },
    });
    await screen.findByText("COL-2026-0001");
    irParaAba(/^RTE$/);
    fireEvent.click(
      await screen.findByRole("button", { name: `rte-${base.id}` }),
    );
    expect(onStatusUpdate).toHaveBeenCalledTimes(1);
  });

  it("aba de custos mostra estimado, real e o total exibido", async () => {
    abrir({ ...base, custo_estimado: 40, custo_real: 55.5 });
    await screen.findByText("COL-2026-0001");
    irParaAba(/Custos_Fin/);
    expect(
      await screen.findByText("Gestão Financeira_Node"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("R$ 55,50").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("R$ 40,00")).toBeInTheDocument();
  });

  it("aba de custos sem valores mostra traço e placeholder zerado", async () => {
    abrir({ ...base, custo_estimado: undefined, custo_real: undefined });
    await screen.findByText("COL-2026-0001");
    irParaAba(/Custos_Fin/);
    expect(
      await screen.findByText("Gestão Financeira_Node"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(4);
    expect(
      screen.getByLabelText("Custo real da coleta em reais"),
    ).toHaveAttribute("placeholder", "0.00");
  });
});

describe("PickupDetailsDialog — timeline", () => {
  it("lista os eventos de auditoria da coleta, mais recentes primeiro", async () => {
    mocks.timeline = {
      data: [
        {
          id: "e1",
          action: "UPDATE",
          created_at: "2026-12-02T15:30:00.000Z",
          new_data: {
            status: "solicitada",
            qtd_recebida: 4,
            peso_efetivo: 11.9,
          },
        },
        {
          id: "e2",
          action: "INSERT",
          created_at: "2026-12-01T10:00:00.000Z",
          new_data: { status: "status_desconhecido" },
        },
      ],
      error: null,
    };
    abrir();
    await screen.findByText("COL-2026-0001");
    irParaAba(/Timeline/);

    expect(
      await screen.findByText("Atualização de Sistema"),
    ).toBeInTheDocument();
    expect(screen.getByText("Injeção de Rede")).toBeInTheDocument();
    expect(screen.getByText("4 UNIDADES")).toBeInTheDocument();
    expect(screen.getByText("11.9 KG")).toBeInTheDocument();
    // rótulo configurado, e o próprio código quando o status não está na configuração
    expect(screen.getAllByText("Solicitada")).toHaveLength(2);
    expect(screen.getByText("status_desconhecido")).toBeInTheDocument();
  });

  it("sem eventos mostra o estado vazio", async () => {
    abrir();
    await screen.findByText("COL-2026-0001");
    irParaAba(/Timeline/);
    expect(
      await screen.findByText("Sequência de histórico não encontrada_NODE"),
    ).toBeInTheDocument();
  });

  it("não consulta o histórico com a ficha fechada", async () => {
    render(
      <PickupDetailsDialog
        open={false}
        onOpenChange={vi.fn()}
        pickup={base}
        statusConfig={statusConfig}
        onStatusUpdate={vi.fn()}
      />,
      { wrapper: withQuery() },
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByText("COL-2026-0001")).toBeNull();
  });
});

describe("PickupDetailsDialog — manifesto com dados parciais", () => {
  it("manifesto sem dados opcionais usa os textos padrão", async () => {
    abrir({
      ...base,
      fornecedores: null,
      transportadoras: null,
      data_prevista_coleta: null,
      qtd_volumes: null,
      observacoes: null,
      status: "chegou_expedicao",
    });
    fireEvent.click(
      await screen.findByRole("button", { name: /Gerar\s+Manifesto_PDF/ }),
    );
    await waitFor(() => expect(mocks.pdf.autoTable).toHaveBeenCalled());
    const corpo = mocks.pdf.autoTable.mock.calls[0][1].body as string[][];
    expect(corpo).toContainEqual(["Fornecedor", "N/A"]);
    expect(corpo).toContainEqual(["Data Prevista", "N/A"]);
    expect(corpo).toContainEqual(["Volumes", "0"]);
    expect(corpo).toContainEqual(["Transporte", "Frota Terceirizada"]);
    expect(mocks.pdf.text).toHaveBeenCalledWith(
      "Nenhuma observação registrada.",
      20,
      130,
      { maxWidth: 170 },
    );
  });

  it("manifesto de Lalamove indica o transporte Lalamove", async () => {
    abrir({ ...base, tipo_coleta: "lalamove" });
    fireEvent.click(
      await screen.findByRole("button", { name: /Gerar\s+Manifesto_PDF/ }),
    );
    await waitFor(() => expect(mocks.pdf.autoTable).toHaveBeenCalled());
    const corpo = mocks.pdf.autoTable.mock.calls[0][1].body as string[][];
    expect(corpo).toContainEqual(["Transporte", "Lalamove"]);
  });

  it("no celular a fileira de abas rola e só vira grade a partir de sm", async () => {
    abrir();
    await screen.findByText("COL-2026-0001");
    const lista = screen.getByRole("tablist");
    expect(lista).toHaveClass(
      "flex",
      "overflow-x-auto",
      "sm:grid",
      "sm:grid-cols-5",
    );
    expect(lista).not.toHaveClass("grid", "grid-cols-5");
    const abas = screen.getAllByRole("tab");
    expect(abas).toHaveLength(5);
    for (const aba of abas) {
      expect(aba).toHaveClass("shrink-0", "max-sm:min-h-[44px]", "max-sm:px-3");
    }
  });
});
