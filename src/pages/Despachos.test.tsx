import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

// Etapa 282 — mover entrega de status. A mutacao vive na pagina (Despachos.tsx:216-247),
// nao ha hook compartilhado com o Kanban (achado: as duas telas seguem separadas).
// Este teste cobre o desenho de Despachos, que era o que mostrava sucesso com zero linhas.

const { fromMock, toastSuccess, toastError, onStatusChangeMock, limitMock } =
  vi.hoisted(() => ({
    fromMock: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    onStatusChangeMock: vi.fn(),
    limitMock: vi.fn(),
  }));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "user-1" } }),
}));

vi.mock("@/hooks/logistics/useRuleTriggers", () => ({
  useRuleTriggers: () => ({ onStatusChange: onStatusChangeMock }),
}));

vi.mock("@/hooks/data/useRealtime", () => ({ useRealtime: () => undefined }));

vi.mock("@/hooks/notifications/useAudioFeedback", () => ({
  useAudioFeedback: () => ({
    playSuccess: vi.fn(),
    playWhoosh: vi.fn(),
    playNotification: vi.fn(),
  }),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

vi.mock("@/components/shipping/ExpeditionDetailsDialog", () => ({
  ExpeditionDetailsDialog: () => null,
}));

vi.mock("@/components/common/ConfirmDialog", () => ({
  ConfirmDialog: () => null,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: fromMock },
}));

import Despachos from "./Despachos";
import { withQuery } from "@/test/renderWithQuery";

const entrega = (status = "pronto_despacho") => ({
  id: "e-1",
  numero_entrega: "ENT-00001234",
  status,
  nf_remessa: "NF-1",
  box_alocado: null,
  tags: null,
  version: 7,
  endereco_entrega: "Rua A, 1",
  created_at: "2026-11-20T10:00:00.000Z",
  cliente: { razao_social: "Cliente X", nome_fantasia: null },
  transportadora: null,
});

/** Duplo do Supabase: a leitura da fila e a escrita de status sao controladas por teste. */
function montarBanco(
  item: ReturnType<typeof entrega>,
  resultado: { error?: unknown; count?: number },
) {
  limitMock.mockResolvedValue({ data: [item], error: null });
  const leitura = {
    select: () => leitura,
    in: () => leitura,
    is: () => leitura,
    order: () => leitura,
    limit: limitMock,
  };
  const escrita = {
    update: vi.fn((..._args: unknown[]) => ({
      eq: () => ({ eq: () => Promise.resolve(resultado) }),
    })),
    insert: vi.fn(() => Promise.resolve({ error: null })),
  };
  fromMock.mockImplementation((tabela: string) =>
    tabela === "entregas" ? { ...leitura, ...escrita } : escrita,
  );
  return escrita;
}

beforeEach(() => {
  vi.clearAllMocks();
  onStatusChangeMock.mockResolvedValue(undefined);
});

const renderPagina = () => render(<Despachos />, { wrapper: withQuery() });

describe("mover entrega de status (Despachos)", () => {
  it("transicao permitida com count 1: um update com a versao lida, sucesso e a fila e recarregada", async () => {
    const banco = montarBanco(entrega(), { error: null, count: 1 });
    renderPagina();

    const botao = await screen.findByRole("button", { name: /PROSSEGUIR/ });
    fireEvent.click(botao);

    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith(
        expect.stringMatching(/Movido para/),
      ),
    );
    expect(banco.update).toHaveBeenCalledTimes(1);
    expect(banco.update.mock.calls[0][0]).toEqual({ status: "cotacao_frete" });
    expect(banco.update.mock.calls[0][1]).toEqual({ count: "exact" });
    expect(onStatusChangeMock).toHaveBeenCalledWith("entrega", "e-1", {
      status: "cotacao_frete",
    });
    await waitFor(() => expect(limitMock).toHaveBeenCalledTimes(2));
    expect(toastError).not.toHaveBeenCalled();
  });

  it("sem destino unico (despachado): nao oferece o botao e nao escreve", async () => {
    const banco = montarBanco(entrega("despachado"), { error: null, count: 1 });
    renderPagina();

    await screen.findByText(/NF_LINKED|NF_PENDING/);
    expect(screen.queryByRole("button", { name: /PROSSEGUIR/ })).toBeNull();
    expect(banco.update).not.toHaveBeenCalled();
  });

  it("count 0 (registro alterado por outro usuario): recusa com a mensagem de conflito, sem anunciar sucesso", async () => {
    const banco = montarBanco(entrega(), { error: null, count: 0 });
    renderPagina();

    fireEvent.click(await screen.findByRole("button", { name: /PROSSEGUIR/ }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        expect.stringMatching(/registro alterado por outro usu/),
      ),
    );
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(banco.update).toHaveBeenCalledTimes(1);
    expect(onStatusChangeMock).not.toHaveBeenCalled();
    expect(banco.insert).not.toHaveBeenCalled();
    expect(banco.insert).not.toHaveBeenCalled();
  });

  it("erro do banco: a mutacao rejeita e o motivo chega ao usuario, sem sucesso", async () => {
    const banco = montarBanco(entrega(), {
      error: { message: "permission denied for table entregas" },
    });
    renderPagina();

    fireEvent.click(await screen.findByRole("button", { name: /PROSSEGUIR/ }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "permission denied for table entregas",
      ),
    );
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(banco.update).toHaveBeenCalledTimes(1);
  });
});
