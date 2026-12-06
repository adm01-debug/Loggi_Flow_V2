import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/test/renderWithQuery";

// Exclusao no sistema e logica (`deleted_at`) e as consultas de tela filtram
// `deleted_at is null`: o registro excluido ficava invisivel e `useSoftDelete.
// restore` nao tinha nenhum chamador. Estes testes fixam a listagem por tabela
// e a restauracao chamando o update da tabela certa.

const { updateMock } = vi.hoisted(() => ({
  updateMock: vi.fn((_tabela: string) => ({
    eq: () => Promise.resolve({ error: null }),
  })),
}));

const EXCLUIDOS: Record<string, Record<string, unknown>[]> = {
  clientes: [
    {
      id: "c-1",
      deleted_at: "2026-12-05T10:00:00Z",
      razao_social: "Cliente Apagado SA",
      nome_fantasia: "Apagado",
      cnpj: "00000000000191",
    },
  ],
  entregas: [
    {
      id: "e-1",
      deleted_at: "2026-12-04T10:00:00Z",
      numero_entrega: "ENT-999",
      status: "pendente",
    },
  ],
};

vi.mock("@/integrations/supabase/client", () => {
  // Cadeia achatada de proposito: o encadeamento do supabase-js em literais
  // aninhados estoura o limite de aninhamento do lint.
  const from = (tabela: string) => {
    const limit = () =>
      Promise.resolve({ data: EXCLUIDOS[tabela] ?? [], error: null });
    const order = () => ({ limit });
    const not = () => ({ order });
    const select = () => ({ not });
    return { select, update: () => updateMock(tabela) };
  };
  return { supabase: { from } };
});

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

import Lixeira from "./Lixeira";

function renderPagina() {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <Lixeira />
    </QueryClientProvider>,
  );
}

describe("Lixeira", () => {
  beforeEach(() => {
    updateMock.mockClear();
  });

  it("lista os registros excluidos das tabelas com exclusao logica", async () => {
    renderPagina();

    expect(await screen.findByText("Cliente Apagado SA")).toBeInTheDocument();
    expect(screen.getByText("ENT-999")).toBeInTheDocument();
    expect(screen.getByText("Clientes")).toBeInTheDocument();
    expect(screen.getByText("Entregas")).toBeInTheDocument();
  });

  it("restaurar chama o update da tabela do registro", async () => {
    renderPagina();

    const botao = await screen.findByRole("button", {
      name: /restaurar cliente apagado sa/i,
    });
    fireEvent.click(botao);

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith("clientes");
  });
});
