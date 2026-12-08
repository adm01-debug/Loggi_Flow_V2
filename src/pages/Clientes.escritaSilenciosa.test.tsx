import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { novoEstadoEscrita } from "@/test/supabaseEscrita";

// O RLS de `clientes` deixa UPDATE so para admin. Para os demais o PostgREST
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
  const cliente = {
    id: "c-1",
    razao_social: "Cliente Teste SA",
    nome_fantasia: "Teste",
    cnpj: null,
    endereco_completo: "Rua A, 1",
    deleted_at: null,
  };
  return { supabase: criarSupabaseEscrita({ clientes: [cliente] }, estado) };
});

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/rodonaves/RTECustomerSync", () => ({
  RTECustomerSync: () => null,
}));
vi.mock("react-confetti", () => ({ default: () => null }));
vi.mock("react-use", () => ({
  useWindowSize: () => ({ width: 1, height: 1 }),
}));
vi.mock("@/components/common/ConfirmProvider", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useConfirm: () => ({ confirm: vi.fn() }),
}));

import Clientes from "./Clientes";

async function abrirMenuDoCliente() {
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
    await screen.findByRole("button", { name: "Excluir 1 clientes" }),
  );
}

function renderPagina() {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={makeQueryClient()}>
        <Clientes />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("Clientes: escrita que o RLS filtra", () => {
  beforeEach(() => {
    estado.resultado = { error: null, count: 1 };
    estado.chamadas.length = 0;
    toastMock.success.mockClear();
    toastMock.error.mockClear();
  });

  it("excluir com count 0 avisa falha e nao diz que foi para a lixeira", async () => {
    estado.resultado = { error: null, count: 0 };
    renderPagina();
    await abrirMenuDoCliente();
    await clicarNoItem(/excluir/i);
    fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
    expect(estado.chamadas[0].args[1]).toEqual({ count: "exact" });
  });

  it("excluir com count 1 segue o caminho feliz", async () => {
    renderPagina();
    await abrirMenuDoCliente();
    await clicarNoItem(/excluir/i);
    fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith(
        "Cliente movido para lixeira!",
        expect.anything(),
      ),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("editar com count 0 avisa falha e nao diz que atualizou", async () => {
    estado.resultado = { error: null, count: 0 };
    renderPagina();
    await abrirMenuDoCliente();
    await clicarNoItem(/editar/i);
    fireEvent.click(await screen.findByRole("button", { name: /^salvar$/i }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it("editar com count 1 segue o caminho feliz", async () => {
    renderPagina();
    await abrirMenuDoCliente();
    await clicarNoItem(/editar/i);
    fireEvent.click(await screen.findByRole("button", { name: /^salvar$/i }));

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith("Cliente atualizado!"),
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
        "1 cliente(s) movidos para lixeira!",
      ),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("desfazer a exclusao com count 0 avisa falha e nao diz que restaurou", async () => {
    renderPagina();
    await abrirMenuDoCliente();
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
