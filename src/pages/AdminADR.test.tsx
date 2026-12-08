import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { makeQueryClient } from "@/test/renderWithQuery";

// RLS de architecture_decisions: so admin escreve. Para quem nao e admin o
// DELETE casa com zero linhas e a tela avisava "ADR removida" sem remover nada.
const mocks = vi.hoisted(() => ({
  escrita: { error: null, count: 1 } as {
    error: { message: string } | null;
    count: number | null;
  },
  deleteArgs: [] as unknown[][],
  toast: vi.fn(),
}));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => ({
    confirmDelete: (_nome: string, aoConfirmar: () => void) => aoConfirmar(),
  }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const adr = {
    id: "adr-1",
    title: "Usar Supabase",
    status: "accepted",
    context: "ctx",
    decision: "dec",
    consequences: "cons",
    created_at: "2026-12-01T10:00:00Z",
  };
  const from = () => {
    const eq = () => Promise.resolve(mocks.escrita);
    const del = (...args: unknown[]) => {
      mocks.deleteArgs.push(args);
      return { eq };
    };
    const order = () => Promise.resolve({ data: [adr], error: null });
    const select = () => ({ order });
    return { select, delete: del };
  };
  return { supabase: { from } };
});

import AdminADR from "./AdminADR";

beforeEach(() => {
  mocks.escrita = { error: null, count: 1 };
  mocks.deleteArgs = [];
  mocks.toast.mockReset();
});

async function excluirAdr() {
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <AdminADR />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByLabelText(/Excluir decis/));
}

describe("AdminADR - excluir decisao", () => {
  it("count 1 pede count exact e avisa sucesso", async () => {
    await excluirAdr();

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith({
        title: "Sucesso",
        description: "ADR removida.",
      }),
    );
    expect(mocks.deleteArgs[0]).toEqual([{ count: "exact" }]);
  });

  it("count 0 (RLS filtrou) avisa falha e nao sucesso", async () => {
    mocks.escrita = { error: null, count: 0 };

    await excluirAdr();

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Erro ao remover ADR",
          variant: "destructive",
        }),
      ),
    );
    expect(mocks.toast).not.toHaveBeenCalledWith({
      title: "Sucesso",
      description: "ADR removida.",
    });
  });
});
