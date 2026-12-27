import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import type { EstadoEscrita } from "@/test/supabaseEscrita";
import { makeQueryClient } from "@/test/renderWithQuery";
import Organizacoes from "./Organizacoes";

const { estado } = vi.hoisted(() => ({
  estado: {
    resultado: { error: null, count: 1 },
    chamadas: [],
  } as EstadoEscrita,
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { criarSupabaseEscrita } = await import("@/test/supabaseEscrita");
  return {
    supabase: criarSupabaseEscrita(
      {
        organizations: [
          {
            id: "org-1",
            name: "Promo Brindes",
            slug: "promo-brindes",
            created_at: null,
          },
        ],
        profiles: [],
      },
      estado,
    ),
  };
});

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

beforeEach(() => {
  estado.resultado = { error: null, count: 1 };
  estado.chamadas = [];
  toast.success.mockReset();
  toast.error.mockReset();
});

function abrirTela() {
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <ConfirmProvider>
        <Organizacoes />
      </ConfirmProvider>
    </QueryClientProvider>,
  );
}

describe("Organizações - editar e excluir na tela", () => {
  it("editar abre o formulário com o nome atual e grava no submit", async () => {
    abrirTela();
    fireEvent.click(await screen.findByLabelText("Editar Promo Brindes"));

    const dialogo = await screen.findByRole("dialog");
    const campo = within(dialogo).getByLabelText("Nome");
    expect(campo).toHaveValue("Promo Brindes");
    expect(
      within(dialogo).getByRole("button", { name: "Salvar" }),
    ).toBeDisabled();

    fireEvent.change(campo, { target: { value: "Promo Gifts" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      estado.chamadas.map((c) => [c.tabela, c.operacao, c.args[0]]),
    ).toEqual([
      ["organizations", "update", { name: "Promo Gifts", slug: "promo-gifts" }],
    ]);
  });

  it("excluir só grava depois da confirmação", async () => {
    abrirTela();
    fireEvent.click(await screen.findByLabelText("Excluir Promo Brindes"));
    expect(estado.chamadas).toEqual([]);

    fireEvent.click(await screen.findByRole("button", { name: "Excluir" }));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Organização excluída"),
    );
    expect(estado.chamadas.map((c) => [c.tabela, c.operacao])).toEqual([
      ["organizations", "delete"],
    ]);
  });

  it("exclusão sem efeito (count 0) aparece como erro", async () => {
    estado.resultado = { error: null, count: 0 };
    abrirTela();
    fireEvent.click(await screen.findByLabelText("Excluir Promo Brindes"));
    fireEvent.click(await screen.findByRole("button", { name: "Excluir" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining("nada foi alterado"),
      ),
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("organização em uso (FK) avisa o motivo, sem mandar tentar de novo", async () => {
    const erro = { message: "violates foreign key constraint", code: "23503" };
    estado.resultado = { error: erro, count: null };
    abrirTela();
    fireEvent.click(await screen.findByLabelText("Excluir Promo Brindes"));
    fireEvent.click(await screen.findByRole("button", { name: "Excluir" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Não foi possível excluir a organização: há usuários ou fretes internos ligados a ela.",
      ),
    );
    expect(toast.success).not.toHaveBeenCalled();
  });
});
