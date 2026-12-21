import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Coleta } from "./types";

// Ficha de coleta: cabeçalho, contato, manifesto em PDF e troca de status.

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
  );
  return { ...props, ...view };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.timeline = { data: [], error: null };
  mocks.resultadoUpdate = { error: null, count: 1 };
  mocks.onStatusChange.mockResolvedValue(undefined);
});

describe("PickupDetailsDialog — cabeçalho e detalhes", () => {
  it("sem coleta não renderiza nada", () => {
    const { container } = abrir(null);
    expect(container.innerHTML).toBe("");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("mostra número, status, fornecedor, endereço, volumes e peso", async () => {
    abrir();
    expect(await screen.findByText("COL-2026-0001")).toBeInTheDocument();
    expect(screen.getByText("Solicitada")).toBeInTheDocument();
    expect(screen.getByText("Fornec")).toBeInTheDocument();
    expect(screen.getByText(/Rua das Coletas, 100/)).toBeInTheDocument();
    expect(screen.getByText("Transp Node")).toBeInTheDocument();
    expect(screen.getByText("Hash_ID: abcdef12")).toBeInTheDocument();
    expect(screen.getByText(/10 dez 2026/)).toBeInTheDocument();
    expect(screen.queryByText("LALAMOVE_ACTIVE")).toBeNull();
    expect(screen.queryByText("TRACKING_LIVE")).toBeNull();
    expect(screen.queryByText(/NF do Fornecedor/)).toBeNull();
  });

  it("sem fornecedor, transportadora ou data usa os textos padrão", async () => {
    abrir({
      ...base,
      fornecedores: null,
      transportadoras: null,
      data_prevista_coleta: null,
    });
    expect(await screen.findByText("Não informado")).toBeInTheDocument();
    expect(screen.getByText("Frota Terceirizada")).toBeInTheDocument();
    expect(screen.getByText("-")).toBeInTheDocument();
  });

  it("usa a razão social quando não há nome fantasia", async () => {
    abrir({
      ...base,
      fornecedores: { razao_social: "Só Razão SA", nome_fantasia: null },
    });
    expect(await screen.findByText("Só Razão SA")).toBeInTheDocument();
  });

  it("coleta Lalamove em trânsito mostra os selos e a localização", async () => {
    abrir({
      ...base,
      tipo_coleta: "lalamove",
      status: "em_transito",
      codigo_rastreamento: "LLM-777",
    });
    expect(await screen.findByText("LALAMOVE_ACTIVE")).toBeInTheDocument();
    expect(screen.getByText("Lalamove Protocol")).toBeInTheDocument();
    expect(screen.getByText(/TRACKING_LIVE/)).toBeInTheDocument();
    expect(screen.getByText("LLM-777")).toBeInTheDocument();
    expect(screen.getByText("Localização Atual")).toBeInTheDocument();
  });

  it("mostra NF, arquivo da NF e responsável pelo recebimento quando existem", async () => {
    abrir({
      ...base,
      nf_fornecedor: "NF-123",
      nf_anexo_url: "https://exemplo.test/nf.pdf",
      responsavel_recebimento: "Maria Conferente",
    });
    expect(await screen.findByText("NF-123")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Abrir NF anexada/ });
    expect(link).toHaveAttribute("href", "https://exemplo.test/nf.pdf");
    expect(screen.getByText("Maria Conferente")).toBeInTheDocument();
  });

  it("botão de edição fecha a ficha e entrega a coleta ao formulário", async () => {
    const onEdit = vi.fn();
    const { onOpenChange } = abrir(base, { onEdit });
    await screen.findByText("COL-2026-0001");
    const botoes = screen.getAllByRole("button");
    const editar = botoes.find(
      (b) => b.querySelector("svg.lucide-pencil") !== null,
    );
    expect(editar).toBeDefined();
    fireEvent.click(editar!);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onEdit).toHaveBeenCalledWith(base);
  });

  it("sem onEdit não há botão de edição", async () => {
    abrir();
    await screen.findByText("COL-2026-0001");
    expect(document.querySelector("svg.lucide-pencil")).toBeNull();
  });
});

describe("PickupDetailsDialog — ações de contato e manifesto", () => {
  it("WhatsApp abre o Zapp com o telefone da transportadora e a coleta como referencia", async () => {
    const abrirJanela = vi.spyOn(window, "open").mockReturnValue(null);
    const pickup = {
      ...base,
      transportadoras: { nome_fantasia: "RTE", whatsapp_operacional: "(11) 98765-4321" },
    };
    abrir(pickup);
    fireEvent.click(await screen.findByRole("button", { name: /WhatsApp/ }));

    expect(mocks.playAction).toHaveBeenCalledTimes(1);
    expect(abrirJanela).toHaveBeenCalledTimes(1);
    const [url, alvo, recursos] = abrirJanela.mock.calls[0];
    const endereco = new URL(String(url));
    expect(endereco.searchParams.get("view")).toBe("inbox");
    expect(endereco.searchParams.get("telefone")).toBe("5511987654321");
    expect(endereco.searchParams.get("origem")).toBe("loggi");
    expect(endereco.searchParams.get("ref")).toBe("t1");
    expect(endereco.searchParams.get("texto")).toBe(
      "Olá, gostaria de tratar sobre a coleta COL-2026-0001.",
    );
    expect(String(url)).not.toContain("wa.me");
    expect(alvo).toBe("_blank");
    expect(recursos).toBe("noopener,noreferrer");
    abrirJanela.mockRestore();
  });

  it("sem WhatsApp operacional na transportadora, avisa em vez de abrir o wa.me", async () => {
    const abrirJanela = vi.spyOn(window, "open").mockReturnValue(null);
    abrir({
      ...base,
      transportadoras: { nome_fantasia: "RTE", whatsapp_operacional: null },
    });
    fireEvent.click(await screen.findByRole("button", { name: /WhatsApp/ }));

    expect(abrirJanela).not.toHaveBeenCalled();
    expect(mocks.toast.error).toHaveBeenCalledWith(
      "A transportadora não tem WhatsApp operacional cadastrado.",
    );
    abrirJanela.mockRestore();
  });

  it("Email navega para o mailto com assunto e mensagem da coleta", async () => {
    const alvo = { href: "" };
    vi.stubGlobal("location", alvo);
    const abrirJanela = vi.spyOn(window, "open").mockReturnValue(null);
    try {
      abrir();
      fireEvent.click(await screen.findByRole("button", { name: /Email/ }));
      expect(mocks.playAction).toHaveBeenCalledTimes(1);
      expect(abrirJanela).not.toHaveBeenCalled();
      expect(alvo.href).toBe(
        `mailto:?subject=Coleta COL-2026-0001&body=${encodeURIComponent("Olá, gostaria de tratar sobre a coleta COL-2026-0001.")}`,
      );
    } finally {
      vi.unstubAllGlobals();
      abrirJanela.mockRestore();
    }
  });

  it("Gerar Manifesto monta o PDF com os dados da coleta e salva o arquivo", async () => {
    abrir();
    fireEvent.click(
      await screen.findByRole("button", { name: /Gerar\s+Manifesto_PDF/ }),
    );
    await waitFor(() =>
      expect(mocks.pdf.autoTable).toHaveBeenCalledTimes(1),
    );

    expect(mocks.playSuccess).toHaveBeenCalledTimes(1);
    expect(mocks.pdf.autoTable).toHaveBeenCalledTimes(1);
    const corpo = mocks.pdf.autoTable.mock.calls[0][1].body as string[][];
    expect(corpo).toContainEqual(["Fornecedor", "Fornec"]);
    expect(corpo).toContainEqual(["Endereço", "Rua das Coletas, 100"]);
    expect(corpo).toContainEqual(["Data Prevista", "10/12/2026"]);
    expect(corpo).toContainEqual(["Volumes", "4"]);
    expect(corpo).toContainEqual(["Peso Estimado", "12.5 KG"]);
    expect(corpo).toContainEqual(["Transporte", "Transp Node"]);
    expect(corpo).toContainEqual(["Status Atual", "Solicitada"]);
    expect(mocks.pdf.text).toHaveBeenCalledWith(
      "ID DO PROTOCOLO: COL-2026-0001",
      20,
      33,
    );
    expect(mocks.pdf.text).toHaveBeenCalledWith("Frágil", 20, 130, {
      maxWidth: 170,
    });
    expect(mocks.pdf.save).toHaveBeenCalledWith("Manifesto_COL-2026-0001.pdf");
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "Manifesto de Coleta gerado com sucesso!",
    );
  });
});

describe("PickupDetailsDialog — troca de status", () => {
  it("falha do banco avisa o usuário e não registra sucesso nem relê a coleta", async () => {
    mocks.resultadoUpdate = {
      error: { message: "permission denied for table coletas" },
      count: 0,
    };
    const { onStatusUpdate } = abrir({ ...base, status: "solicitada" });
    fireEvent.click(
      await screen.findByRole("button", { name: /Iniciar Trânsito/ }),
    );

    await waitFor(() => expect(mocks.toast.error).toHaveBeenCalledTimes(1));
    expect(String(mocks.toast.error.mock.calls[0][0])).toContain(
      "atualizar o status",
    );
    expect(mocks.toast.success).not.toHaveBeenCalled();
    expect(mocks.onStatusChange).not.toHaveBeenCalled();
    expect(onStatusUpdate).not.toHaveBeenCalled();
  });

  it("sucesso dispara regras, toast com o rótulo e releitura da coleta", async () => {
    const { onStatusUpdate } = abrir({ ...base, status: "em_transito" });
    fireEvent.click(
      await screen.findByRole("button", { name: /Registrar\s+Chegada/ }),
    );

    await waitFor(() => expect(onStatusUpdate).toHaveBeenCalledTimes(1));
    expect(mocks.update.mock.calls[0][0]).toEqual({
      status: "chegou_expedicao",
    });
    expect(mocks.toast.success).toHaveBeenCalledWith(
      "Status atualizado para: Chegou",
    );
    expect(mocks.onStatusChange).toHaveBeenCalledWith("coleta", base.id, {
      status: "chegou_expedicao",
    });
    expect(mocks.playSuccess).toHaveBeenCalled();
  });

  it("em chegou_expedicao o botão abre a aba de conferência", async () => {
    abrir({ ...base, status: "chegou_expedicao" });
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Abrir\s+Conferência Blindada/,
      }),
    );
    expect(mocks.playWhoosh).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole("button", { name: "conferencia-ok" }),
    ).toBeInTheDocument();
  });
});
