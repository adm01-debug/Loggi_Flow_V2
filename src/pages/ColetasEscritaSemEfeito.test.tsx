import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { TooltipProvider } from "@/components/ui/tooltip";

// UPDATE em coletas é só para admin. Sem { count: "exact" } o RLS que esconde a
// linha responde sucesso com zero linhas e a tela avisava "Coleta movida para
// lixeira!" (e oferecia "Desfazer") sem ter gravado nada.

const { updateMock, toastSuccess, toastError } = vi.hoisted(() => ({
  updateMock: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

const COLETA = {
  id: "c-1",
  numero_coleta: "COL-0001",
  endereco_coleta: "Rua das Flores, 100",
  contato_coleta: null,
  tipo_coleta: "fornecedor",
  fornecedor_id: null,
  transportadora_id: null,
  data_prevista_coleta: null,
  data_efetiva_coleta: null,
  qtd_volumes: 1,
  peso_estimado_kg: 1,
  codigo_rastreamento: null,
  status: "pendente",
  observacoes: null,
  created_at: "2026-12-05T10:00:00Z",
  version: 1,
  fornecedores: null,
  transportadoras: null,
};

vi.mock("@/integrations/supabase/client", () => {
  const from = () => {
    const leitura: Record<string, unknown> = {};
    for (const m of ["select", "is", "eq", "order", "in"]) {
      leitura[m] = () => leitura;
    }
    leitura.limit = () => Promise.resolve({ data: [COLETA], error: null });
    leitura.maybeSingle = () => Promise.resolve({ data: null, error: null });
    return { ...leitura, update: updateMock };
  };
  return { supabase: { from } };
});

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/common/RealtimeBadge", () => ({
  RealtimeBadge: () => null,
}));
// jsdom não tem layout: a lista virtualizada não renderiza nenhuma linha.
vi.mock("@/components/common/VirtualizedList", () => ({
  VirtualizedList: ({
    items,
    renderItem,
  }: {
    items: unknown[];
    renderItem: (item: unknown, index: number) => React.ReactNode;
  }) => <div>{items.map((item, i) => renderItem(item, i))}</div>,
}));
vi.mock("@/hooks/data/useRealtime", () => ({ useRealtime: () => undefined }));
vi.mock("@/components/coletas/PickupDialog", () => ({
  PickupDialog: () => null,
}));
vi.mock("@/components/coletas/PickupDetailsDialog", () => ({
  PickupDetailsDialog: () => null,
}));
vi.mock("@/hooks/notifications/useAudioFeedback", () => ({
  useAudioFeedback: () => ({ playAction: vi.fn() }),
}));

import Coletas from "./Coletas";

/** update(valores, opcoes) -> { eq } que resolve com o resultado dado. */
function montarUpdate(resultado: { error?: unknown; count?: number | null }) {
  const eq = vi.fn(() => Promise.resolve(resultado));
  updateMock.mockReturnValue({ eq });
  return { eq };
}

function renderPagina() {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <TooltipProvider>
        <MemoryRouter initialEntries={["/coletas"]}>
          <Coletas />
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function excluirPelaTela() {
  await screen.findByText("COL-0001");
  fireEvent.click(await screen.findByTitle("Excluir coleta"));
  fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));
}

describe("Coletas — escrita sem efeito", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Excluir com count 1 pede count exact e avisa sucesso", async () => {
    const { eq } = montarUpdate({ error: null, count: 1 });
    renderPagina();

    await excluirPelaTela();

    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith(
        "Coleta movida para lixeira!",
        expect.any(Object),
      ),
    );
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ deleted_at: expect.any(String) }),
      { count: "exact" },
    );
    expect(eq).toHaveBeenCalledWith("id", "c-1");
    expect(toastError).not.toHaveBeenCalled();
  });

  it("Excluir com count 0 avisa falha e não avisa sucesso nem oferece desfazer", async () => {
    montarUpdate({ error: null, count: 0 });
    renderPagina();

    await excluirPelaTela();

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        expect.stringContaining("Mover a coleta para a lixeira"),
      ),
    );
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("Desfazer com count 0 avisa falha e não avisa restaurada", async () => {
    montarUpdate({ error: null, count: 1 });
    renderPagina();
    await excluirPelaTela();
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());

    // O "Desfazer" do toast dispara a restauração; agora o RLS não deixa gravar.
    montarUpdate({ error: null, count: 0 });
    const opcoes = toastSuccess.mock.calls[0][1] as {
      action: { onClick: () => void };
    };
    opcoes.action.onClick();

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        expect.stringContaining("Restaurar a coleta"),
      ),
    );
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(updateMock).toHaveBeenLastCalledWith(
      { deleted_at: null },
      { count: "exact" },
    );
  });

  it("Desfazer com count 1 avisa restaurada", async () => {
    montarUpdate({ error: null, count: 1 });
    renderPagina();
    await excluirPelaTela();
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());

    const opcoes = toastSuccess.mock.calls[0][1] as {
      action: { onClick: () => void };
    };
    opcoes.action.onClick();

    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith("Coleta restaurada!"),
    );
    expect(toastError).not.toHaveBeenCalled();
  });
});
