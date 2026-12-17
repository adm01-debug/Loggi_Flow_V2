import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { novoEstadoEscrita } from "@/test/supabaseEscrita";

// `clienteSchema` e `validateForm` (src/lib/validations.ts) existiam desde o
// inicio sem nenhum consumidor de producao: a tela so conferia se dois campos
// estavam vazios, entao endereco de 5 letras e CNPJ com digito errado entravam
// no cadastro. Estes casos provam que o envio agora passa pelo schema.

const { estado, toastMock } = vi.hoisted(() => ({
  estado: {
    resultado: { error: null, count: 1 },
    chamadas: [],
  } as ReturnType<typeof novoEstadoEscrita>,
  toastMock: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { criarSupabaseEscrita } = await import("@/test/supabaseEscrita");
  return { supabase: criarSupabaseEscrita({ clientes: [] }, estado) };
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
vi.mock("@/components/rodonaves/RTECoberturaCliente", () => ({
  RTECoberturaCliente: () => null,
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

function renderComDialogoAberto() {
  return render(
    <MemoryRouter initialEntries={["/clientes?novo-cliente=1"]}>
      <QueryClientProvider client={makeQueryClient()}>
        <Clientes />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

function preencher(rotulo: RegExp, valor: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
}

async function cadastrar() {
  const dialogo = within(await screen.findByRole("dialog"));
  fireEvent.click(dialogo.getByRole("button", { name: "Cadastrar" }));
}

async function avisoDoDialogo() {
  const dialogo = within(await screen.findByRole("dialog"));
  return dialogo.findByRole("alert");
}

describe("Clientes: validacao do schema antes de gravar", () => {
  beforeEach(() => {
    estado.resultado = { error: null, count: 1 };
    estado.chamadas.length = 0;
    toastMock.success.mockClear();
    toastMock.error.mockClear();
  });

  it("endereco curto bloqueia o insert e mostra o motivo", async () => {
    renderComDialogoAberto();
    await screen.findByLabelText(/razão social/i);
    preencher(/razão social/i, "Cliente Teste SA");
    preencher(/endereço/i, "Rua A");
    await cadastrar();

    const aviso = await avisoDoDialogo();
    expect(aviso.textContent).toContain("Endereço");
    expect(aviso.textContent).toContain("no mínimo 10 caracteres");
    expect(estado.chamadas).toHaveLength(0);
  });

  it("CNPJ com digito verificador errado bloqueia o insert", async () => {
    renderComDialogoAberto();
    await screen.findByLabelText(/razão social/i);
    preencher(/razão social/i, "Cliente Teste SA");
    preencher(/endereço/i, "Rua das Flores, 100");
    const campoCnpj = (
      await screen.findByRole("dialog")
    ).querySelector<HTMLInputElement>(
      'input[inputmode="numeric"][autocomplete="off"]',
    );
    expect(campoCnpj).not.toBeNull();
    fireEvent.change(campoCnpj as HTMLInputElement, {
      target: { value: "11.111.111/1111-11" },
    });
    await cadastrar();

    const aviso = await avisoDoDialogo();
    expect(aviso.textContent).toContain("CNPJ");
    expect(estado.chamadas).toHaveLength(0);
  });

  it("dados validos seguem para o insert", async () => {
    renderComDialogoAberto();
    await screen.findByLabelText(/razão social/i);
    preencher(/razão social/i, "Cliente Teste SA");
    preencher(/endereço/i, "Rua das Flores, 100");
    await cadastrar();

    await waitFor(() => expect(estado.chamadas).toHaveLength(1));
    expect(estado.chamadas[0]).toMatchObject({
      tabela: "clientes",
      operacao: "insert",
    });
    expect(within(screen.getByRole("dialog")).queryByRole("alert")).toBeNull();
  });
});
