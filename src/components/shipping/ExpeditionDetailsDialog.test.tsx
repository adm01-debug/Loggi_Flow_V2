import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Truck } from "lucide-react";
import { ExpeditionDetailsDialog } from "./ExpeditionDetailsDialog";
import { withQuery } from "@/test/renderWithQuery";

// A policy de UPDATE em `entregas` exige admin. Quando o RLS filtra, o PostgREST
// devolve `error: null` com `count: 0`: as tres escritas do modal (link de rastreio,
// etiqueta, status) avisavam sucesso sem ter gravado.

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  insert: vi.fn(),
  resultado: { error: null, count: 1 } as {
    error: { message: string } | null;
    count: number | null;
  },
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  playSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/hooks/notifications/useAudioFeedback", () => ({
  useAudioFeedback: () => ({
    playSuccess: mocks.playSuccess,
    playWhoosh: vi.fn(),
  }),
}));

vi.mock("./DeliveryReceiptUpload", () => ({
  DeliveryReceiptUpload: () => null,
}));

const tabelaEntregas = {
  update: (payload: unknown, opcoes: unknown) => {
    mocks.update(payload, opcoes);
    return { eq: () => Promise.resolve(mocks.resultado) };
  },
};

const tabelaHistorico = {
  select: () => ({
    eq: () => ({
      order: () => ({
        limit: () => Promise.resolve({ data: [], error: null }),
      }),
    }),
  }),
  insert: (payload: unknown) => {
    mocks.insert(payload);
    return Promise.resolve({ error: null });
  },
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) =>
      tabela === "entregas" ? tabelaEntregas : tabelaHistorico,
  },
}));

const statusConfig = {
  pronto_despacho: { label: "Pronto", color: "", icon: Truck },
  cotacao_frete: { label: "Cotação", color: "", icon: Truck },
};

// A aba inicial passou a montar ApurarFreteFinal, que usa TanStack Query:
// sem provider o render quebra antes de chegar no que estes testes conferem.
function montar(onStatusUpdate = vi.fn()) {
  render(
    <ExpeditionDetailsDialog
      open
      onOpenChange={vi.fn()}
      delivery={{
        id: "e1",
        numero_entrega: "ENT-1",
        status: "pronto_despacho",
        created_at: "2026-12-01T00:00:00Z",
        link_rastreamento: null,
        tags: [],
      }}
      statusConfig={statusConfig}
      onStatusUpdate={onStatusUpdate}
    />,
    { wrapper: withQuery() },
  );
  return onStatusUpdate;
}

function digitarLinkESalvar() {
  fireEvent.change(
    screen.getByLabelText("Link de rastreio da transportadora"),
    { target: { value: "https://rastreio.com/abc" } },
  );
  fireEvent.click(screen.getByRole("button", { name: /Salvar/ }));
}

describe("ExpeditionDetailsDialog: escrita sem efeito", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resultado = { error: null, count: 1 };
  });

  it("salva o link de rastreio e avisa sucesso quando gravou", async () => {
    const onStatusUpdate = montar();
    digitarLinkESalvar();

    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalled());
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        link_rastreamento: "https://rastreio.com/abc",
      }),
      { count: "exact" },
    );
    expect(onStatusUpdate).toHaveBeenCalled();
  });

  it("link de rastreio: count 0 vira erro, nao sucesso", async () => {
    mocks.resultado = { error: null, count: 0 };
    const onStatusUpdate = montar();
    digitarLinkESalvar();

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(mocks.toastError.mock.calls[0][0]).toContain("nada foi alterado");
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.playSuccess).not.toHaveBeenCalled();
    expect(onStatusUpdate).not.toHaveBeenCalled();
  });

  it("etiqueta: count 0 vira erro, nao sucesso", async () => {
    mocks.resultado = { error: null, count: 0 };
    const onStatusUpdate = montar();
    fireEvent.click(screen.getByRole("button", { name: /frágil/ }));

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(mocks.toastError.mock.calls[0][0]).toContain("nada foi alterado");
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(onStatusUpdate).not.toHaveBeenCalled();
  });

  it("status: count 0 vira erro, sem historico e sem sucesso", async () => {
    mocks.resultado = { error: null, count: 0 };
    const onStatusUpdate = montar();
    fireEvent.click(screen.getByRole("button", { name: /Iniciar Cotação/ }));

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(mocks.toastError.mock.calls[0][0]).toContain("nada foi alterado");
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(onStatusUpdate).not.toHaveBeenCalled();
  });

  it("status: count 1 grava historico e avisa sucesso", async () => {
    const onStatusUpdate = montar();
    fireEvent.click(screen.getByRole("button", { name: /Iniciar Cotação/ }));

    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalled());
    expect(mocks.insert).toHaveBeenCalled();
    expect(onStatusUpdate).toHaveBeenCalled();
  });
});

describe("ExpeditionDetailsDialog: abas no celular", () => {
  it("fileira rola no celular e só vira grade de 4 colunas a partir de sm", () => {
    montar();
    const lista = screen.getByRole("tablist");
    expect(lista).toHaveClass(
      "flex",
      "overflow-x-auto",
      "sm:grid",
      "sm:grid-cols-4",
    );
    expect(lista).not.toHaveClass("grid", "grid-cols-4");
    const abas = screen.getAllByRole("tab");
    expect(abas).toHaveLength(4);
    for (const aba of abas) {
      expect(aba).toHaveClass("shrink-0", "max-sm:min-h-[44px]", "max-sm:px-3");
    }
  });

  it("a segunda etiqueta mantém a primeira, sem reabrir o modal", async () => {
    vi.clearAllMocks();
    mocks.resultado = { error: null, count: 1 };
    montar();
    fireEvent.click(screen.getByRole("button", { name: /frágil/ }));
    await waitFor(() => expect(mocks.playSuccess).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: /urgente/ }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2));

    expect(mocks.update.mock.calls[1][0]).toMatchObject({
      tags: ["frágil", "urgente"],
    });
  });

  it("link e etiqueta gravando ao mesmo tempo não se apagam", async () => {
    vi.clearAllMocks();
    const respostas: (() => void)[] = [];
    const original = tabelaEntregas.update;
    tabelaEntregas.update = (payload: unknown, opcoes: unknown) => {
      mocks.update(payload, opcoes);
      return {
        eq: () =>
          new Promise<typeof mocks.resultado>((resolve) =>
            respostas.push(() => resolve({ error: null, count: 1 })),
          ),
      };
    };
    try {
      montar();
      fireEvent.change(
        screen.getByLabelText("Link de rastreio da transportadora"),
        { target: { value: "https://rastreio.exemplo.com/1" } },
      );
      fireEvent.click(screen.getByRole("button", { name: /Salvar/ }));
      fireEvent.click(screen.getByRole("button", { name: /frágil/ }));
      await waitFor(() => expect(respostas).toHaveLength(2));
      await act(async () => respostas[1]());
      await act(async () => respostas[0]());

      fireEvent.click(screen.getByRole("button", { name: /urgente/ }));
      await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(3));
      expect(mocks.update.mock.calls[2][0]).toMatchObject({
        tags: ["frágil", "urgente"],
      });
    } finally {
      tabelaEntregas.update = original;
    }
  });
});
