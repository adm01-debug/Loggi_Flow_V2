import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { novoEstadoEscrita } from "@/test/supabaseEscrita";

// O RLS de `fretes_internos` deixa UPDATE/DELETE so para admin. Para os demais o PostgREST
// devolve `{ error: null, count: 0 }` e a tela avisava "atualizado!" sem gravar.

const { historico, estado, toastMock } = vi.hoisted(() => ({
  historico: { history: [], isLoading: false },
  estado: {
    resultado: { error: null, count: 1 },
    chamadas: [],
  } as ReturnType<typeof novoEstadoEscrita>,
  toastMock: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { criarSupabaseEscrita } = await import("@/test/supabaseEscrita");
  const frete = {
    id: "fr-1",
    origem: "Matriz",
    destino: "Filial",
    motorista: null,
    quantidade_itens: 3,
    previsao_entrega: null,
    xp_reward: 0,
    observacoes: null,
    status: "pendente",
    deleted_at: null,
    created_at: "2026-12-05T10:00:00Z",
  };
  return {
    supabase: criarSupabaseEscrita({ fretes_internos: [frete] }, estado),
  };
});

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/hooks/security/useEntityHistory", () => ({
  useEntityHistory: () => historico,
}));
vi.mock("@/components/common/ConfirmProvider", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useConfirm: () => ({ confirm: vi.fn() }),
}));

import FretesInternos from "./FretesInternos";

async function abrirMenuDoFrete() {
  const gatilho = await waitFor(() => {
    const el = document.querySelector('[aria-haspopup="menu"]');
    if (!el) throw new Error("menu ainda nao renderizou");
    return el;
  });
  fireEvent.keyDown(gatilho, { key: "Enter" });
}

async function clicarNoItem(nome: RegExp) {
  fireEvent.click(await screen.findByRole("menuitem", { name: nome }));
}

function renderPagina() {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={makeQueryClient()}>
        <FretesInternos />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("FretesInternos: escrita que o RLS filtra", () => {
  beforeEach(() => {
    estado.resultado = { error: null, count: 1 };
    estado.chamadas.length = 0;
    toastMock.success.mockClear();
    toastMock.error.mockClear();
  });

  it("excluir com count 0 avisa falha e nao diz que excluiu", async () => {
    estado.resultado = { error: null, count: 0 };
    renderPagina();
    await abrirMenuDoFrete();
    await clicarNoItem(/excluir/i);
    fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
    expect(estado.chamadas[0].args[1]).toEqual({ count: "exact" });
  });

  it("excluir com count 1 segue o caminho feliz", async () => {
    renderPagina();
    await abrirMenuDoFrete();
    await clicarNoItem(/excluir/i);
    fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith("Frete excluído!"),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("editar com count 0 avisa falha e nao diz que atualizou", async () => {
    estado.resultado = { error: null, count: 0 };
    renderPagina();
    await abrirMenuDoFrete();
    await clicarNoItem(/editar/i);
    fireEvent.click(await screen.findByRole("button", { name: /^salvar$/i }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it("editar com count 1 segue o caminho feliz", async () => {
    renderPagina();
    await abrirMenuDoFrete();
    await clicarNoItem(/editar/i);
    fireEvent.click(await screen.findByRole("button", { name: /^salvar$/i }));

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith("Frete atualizado!"),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("iniciar transito com count 0 avisa falha e nao diz que atualizou o status", async () => {
    estado.resultado = { error: null, count: 0 };
    renderPagina();
    await abrirMenuDoFrete();
    await clicarNoItem(/iniciar tr/i);

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it("iniciar transito com count 1 segue o caminho feliz", async () => {
    renderPagina();
    await abrirMenuDoFrete();
    await clicarNoItem(/iniciar tr/i);

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith("Status atualizado!"),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("acao em lote com count 0 avisa falha e nao diz que atualizou os fretes", async () => {
    estado.resultado = { error: null, count: 0 };
    renderPagina();
    fireEvent.click((await screen.findAllByRole("checkbox"))[0]);
    fireEvent.click(
      await screen.findByRole("button", { name: /marcar entregue/i }),
    );

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it("acao em lote com count 1 segue o caminho feliz", async () => {
    renderPagina();
    fireEvent.click((await screen.findAllByRole("checkbox"))[0]);
    fireEvent.click(
      await screen.findByRole("button", { name: /marcar entregue/i }),
    );

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith(
        "1 frete(s) atualizado(s)!",
      ),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });
});

describe("FretesInternos: aba Histórico", () => {
  it("diz que está carregando em vez de afirmar que não há eventos", async () => {
    historico.isLoading = true;
    renderPagina();

    await abrirMenuDoFrete();
    await clicarNoItem(/^ver$/i);
    fireEvent.mouseDown(await screen.findByRole("tab", { name: /histórico/i }));

    expect(
      await screen.findByText("Carregando histórico..."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Nenhum evento registrado"),
    ).not.toBeInTheDocument();
    historico.isLoading = false;
  });
});
