import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { novoEstadoEscrita } from "@/test/supabaseEscrita";

// O RLS de `transportadoras`, `freight_selection_rules` e
// `freight_integration_mappings` deixa UPDATE/DELETE so para admin. Para os demais
// o PostgREST devolve `{ error: null, count: 0 }` e a tela avisava sucesso (ou,
// sem `onError`, nao avisava nada) sem ter gravado.

const { estado, toastMock } = vi.hoisted(() => ({
  estado: {
    resultado: { error: null, count: 1 },
    chamadas: [],
  } as ReturnType<typeof novoEstadoEscrita>,
  toastMock: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { criarSupabaseEscrita } = await import("@/test/supabaseEscrita");
  return {
    supabase: criarSupabaseEscrita(
      {
        transportadoras_publicas: [
          {
            id: "t-1",
            nome_fantasia: "Rodo Teste",
            credentials: {},
            regioes_atendidas: [],
            prazo_medio_dias: 3,
            non_api_config: null,
            deleted_at: null,
          },
        ],
        freight_selection_rules: [
          {
            id: "r-1",
            event_type: "padrao",
            max_sla_days: 5,
            price_weight: 1,
            time_weight: 1,
            performance_weight: 1,
            is_active: true,
            is_default: false,
          },
        ],
        freight_integration_mappings: [
          {
            id: "m-1234567890",
            transportadora_id: "t-1",
            source_type: "webhook",
            is_active: true,
            mapping_config: null,
            transportadora: { nome_fantasia: "Rodo Teste" },
          },
        ],
      },
      estado,
    ),
  };
});

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: true, user: { id: "u-1" }, roles: ["admin"] }),
}));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/common/ConfirmProvider", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useConfirm: () => ({
    confirm: vi.fn(),
    confirmDelete: (_nome: string, aoConfirmar: () => void) => aoConfirmar(),
  }),
}));

import ConfiguracoesFrete from "./ConfiguracoesFrete";

function renderPagina() {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={makeQueryClient()}>
        <ConfiguracoesFrete />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

function abrirAba(nome: RegExp) {
  fireEvent.mouseDown(screen.getByRole("tab", { name: nome }), {
    button: 0,
    ctrlKey: false,
  });
}

async function editarCredencial() {
  fireEvent.click(await screen.findByRole("button", { name: /rodo teste/i }));
  // A credencial em si agora so vai ao servidor cifrada por RPC; a escrita direta
  // que este teste cobre e a da configuracao da transportadora (prazo medio).
  const campo = await screen.findByLabelText(/prazo m/i);
  fireEvent.change(campo, { target: { value: "4" } });
  fireEvent.click(screen.getByRole("button", { name: /salvar prazo/i }));
}

async function excluirRegra() {
  renderPagina();
  abrirAba(/regras de sele/i);
  fireEvent.click(
    await screen.findByRole("button", { name: /excluir regra de padrao/i }),
  );
}

async function alternarGateway() {
  renderPagina();
  abrirAba(/integra/i);
  fireEvent.click(await screen.findByRole("switch"));
}

describe("ConfiguracoesFrete: escrita que o RLS filtra", () => {
  beforeEach(() => {
    estado.resultado = { error: null, count: 1 };
    estado.chamadas.length = 0;
    toastMock.success.mockClear();
    toastMock.error.mockClear();
  });

  it("atualizar transportadora com count 0 avisa falha e nao diz que atualizou", async () => {
    estado.resultado = { error: null, count: 0 };
    renderPagina();
    await editarCredencial();

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
    expect(estado.chamadas[0].args[1]).toEqual({ count: "exact" });
  });

  it("atualizar transportadora com count 1 segue o caminho feliz", async () => {
    renderPagina();
    await editarCredencial();

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith(
        "Configuração da transportadora atualizada!",
      ),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("excluir regra com count 0 avisa falha e nao diz que excluiu", async () => {
    estado.resultado = { error: null, count: 0 };
    await excluirRegra();

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
    expect(estado.chamadas[0].args[0]).toEqual({ count: "exact" });
  });

  it("excluir regra com count 1 segue o caminho feliz", async () => {
    await excluirRegra();

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith("Regra excluída"),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("alternar gateway com count 0 avisa falha e nao diz que atualizou", async () => {
    estado.resultado = { error: null, count: 0 };
    await alternarGateway();

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(toastMock.error.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it("alternar gateway com count 1 segue o caminho feliz", async () => {
    await alternarGateway();

    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith("Gateway atualizado!"),
    );
    expect(toastMock.error).not.toHaveBeenCalled();
  });
});
