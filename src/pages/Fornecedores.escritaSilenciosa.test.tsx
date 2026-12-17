import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { novoEstadoEscrita } from "@/test/supabaseEscrita";

// O RLS de `fornecedores` deixa UPDATE so para admin. Para os demais o PostgREST
// devolve `{ error: null, count: 0 }` e a tela avisava "atualizado!" sem gravar.

const { estado, toastMock } = vi.hoisted(() => ({
  estado: {
    resultado: { error: null, count: 1 },
    chamadas: [],
  } as ReturnType<typeof novoEstadoEscrita>,
  toastMock: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { criarSupabaseEscrita } = await import("@/test/supabaseEscrita");
  const fornecedor = {
    id: "f-1",
    razao_social: "Fornecedor Teste SA",
    nome_fantasia: "Teste",
    cnpj: null,
    endereco_completo: "Rua A, 1",
    deleted_at: null,
  };
  return {
    supabase: criarSupabaseEscrita({ fornecedores: [fornecedor] }, estado),
  };
});

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/common/ConfirmProvider", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useConfirm: () => ({ confirm: vi.fn() }),
}));

import Fornecedores from "./Fornecedores";

async function abrirMenuDoFornecedor() {
  const gatilho = await waitFor(() => {
    const el = document.querySelector('[aria-haspopup="menu"]');
    if (!el) throw new Error("menu ainda nao renderizou");
    return el;
  });
  fireEvent.pointerDown(gatilho, { button: 0, ctrlKey: false });
  fireEvent.keyDown(gatilho, { key: "Enter" });
}

async function clicarNoItem(nome: RegExp) {
  fireEvent.click(await screen.findByRole("menuitem", { name: nome }));
}

async function excluirEmLote() {
  fireEvent.click((await screen.findAllByRole("checkbox"))[0]);
  fireEvent.click(
    await screen.findByRole("button", { name: /excluir selecionados/i }),
  );
  fireEvent.change(await screen.findByPlaceholderText(/digite "excluir"/i), {
    target: { value: "EXCLUIR" },
  });
  fireEvent.click(
    await screen.findByRole("button", { name: "Excluir 1 fornecedores" }),
  );
}

function renderPagina() {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={makeQueryClient()}>
        <Fornecedores />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("Fornecedores: escrita que o RLS filtra", () => {
  beforeEach(() => {
    estado.resultado = { error: null, count: 1 };
    estado.chamadas.length = 0;
    toastMock.success.mockClear();
    toastMock.error.mockClear();
  });

  it("excluir com count 0 avisa falha e nao diz que foi para a lixeira", async () => {
    estado.resultado = { error: null, count: 0 };
    renderPagina();
    await abrirMenuDoFornecedor();
    await clicarNoItem(/excluir/i);
    fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
    expect(estado.chamadas[0].args[1]).toEqual({ count: "exact" });
  });

  it("excluir com count 1 segue o caminho feliz", async () => {
    renderPagina();
    await abrirMenuDoFornecedor();
    await clicarNoItem(/excluir/i);
    fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith(
        "Fornecedor movido para lixeira!",
        expect.anything(),
      ),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("editar com count 0 avisa falha e nao diz que atualizou", async () => {
    estado.resultado = { error: null, count: 0 };
    renderPagina();
    await abrirMenuDoFornecedor();
    await clicarNoItem(/editar/i);
    fireEvent.click(await screen.findByRole("button", { name: /^salvar$/i }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it("editar com count 1 segue o caminho feliz", async () => {
    renderPagina();
    await abrirMenuDoFornecedor();
    await clicarNoItem(/editar/i);
    fireEvent.click(await screen.findByRole("button", { name: /^salvar$/i }));

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith("Fornecedor atualizado!"),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("excluir em lote com count 0 avisa falha e nao diz que moveu para a lixeira", async () => {
    estado.resultado = { error: null, count: 0 };
    renderPagina();
    await excluirEmLote();

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it("excluir em lote com count 1 segue o caminho feliz", async () => {
    renderPagina();
    await excluirEmLote();

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith(
        "1 fornecedor(es) movidos para lixeira!",
      ),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("desfazer a exclusao com count 0 avisa falha e nao diz que restaurou", async () => {
    renderPagina();
    await abrirMenuDoFornecedor();
    await clicarNoItem(/excluir/i);
    fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledTimes(1));
    const { action } = toastMock.success.mock.calls[0][1] as {
      action: { onClick: () => void };
    };

    estado.resultado = { error: null, count: 0 };
    toastMock.success.mockClear();
    action.onClick();

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
  });
});
