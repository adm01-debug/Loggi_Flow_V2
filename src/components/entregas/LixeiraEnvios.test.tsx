import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LixeiraEnvios } from "./LixeiraEnvios";

const updates: Array<Record<string, unknown>> = [];
let excluidos: unknown[] = [];

const builder = {
  select: () => builder,
  not: () => builder,
  order: () => builder,
  limit: async () => ({ data: excluidos, error: null }),
  update: (payload: Record<string, unknown>) => {
    updates.push(payload);
    return {
      in: async (_col: string, ids: string[]) => ({
        error: null,
        count: ids.length,
      }),
    };
  },
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => builder },
}));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));

const renderLixeira = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <LixeiraEnvios open onOpenChange={() => {}} />
    </QueryClientProvider>,
  );
};

describe("Lixeira de envios", () => {
  beforeEach(() => {
    updates.length = 0;
    excluidos = [];
  });

  it("mostra os envios excluídos com número, cliente e data de exclusão", async () => {
    excluidos = [
      {
        id: "e1",
        numero_entrega: "LT-900",
        endereco_entrega: "Rua A, 10",
        contato_cliente: "11 99999-0000",
        status: "pendente",
        deleted_at: "2026-12-14T10:00:00.000Z",
        cliente: { id: "c1", razao_social: "ACME LTDA", nome_fantasia: null },
      },
    ];
    renderLixeira();
    expect(await screen.findByText(/LT-900/)).toBeTruthy();
    expect(screen.getByText(/ACME LTDA/)).toBeTruthy();
    expect(screen.getByText(/excluído em/)).toBeTruthy();
  });

  it("avisa quando a lixeira está vazia", async () => {
    renderLixeira();
    expect(await screen.findByText("Lixeira vazia")).toBeTruthy();
  });

  it("restaurar todos limpa o deleted_at dos excluídos", async () => {
    excluidos = [
      {
        id: "e1",
        numero_entrega: "LT-900",
        endereco_entrega: "Rua A, 10",
        contato_cliente: null,
        status: "pendente",
        deleted_at: "2026-12-14T10:00:00.000Z",
        cliente: null,
      },
      {
        id: "e2",
        numero_entrega: "LT-901",
        endereco_entrega: "Rua B, 20",
        contato_cliente: null,
        status: "entregue",
        deleted_at: "2026-12-14T11:00:00.000Z",
        cliente: null,
      },
    ];
    renderLixeira();
    await screen.findByText(/LT-900/);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Restaurar todos \(2\)/ }),
      ).toBeTruthy(),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Restaurar todos \(2\)/ }),
    );
    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).toEqual({ deleted_at: null });
  });
});
