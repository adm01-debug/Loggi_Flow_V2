import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

// Marcar como lida e excluir uma notificacao gravavam sem conferir quantas
// linhas foram afetadas: com o RLS escondendo a linha (zero linhas, `error`
// nulo) a tela avisava "Excluida!" e a notificacao voltava no proximo carregamento.

const { toastSuccess, toastError, banco } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  banco: {
    resultado: { error: null as unknown, count: 1 as number | null },
    chamadas: [] as Array<{ operacao: string; opcoes: unknown }>,
  },
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" } }),
}));

vi.mock("@/hooks/data/useNotificacoesRealtime", () => ({
  useNotificacoesRealtime: () => undefined,
}));

vi.mock("@/components/notifications/PushNotificationCard", () => ({
  PushNotificationCard: () => null,
}));

vi.mock("@/hooks/data/useNotificacoesPage", () => ({
  TIPOS_NOTIFICACAO: ["info"],
  useNotificacoesPage: () => ({
    rows: [
      {
        id: "n-1",
        user_id: "u-1",
        type: "info",
        title: "Coleta atrasada",
        message: "Coleta 10 passou do prazo",
        read: false,
        created_at: new Date().toISOString(),
      },
    ],
    stats: { total: 1, unread: 1 },
    total: 1,
    currentPage: 1,
    totalPages: 1,
    pageSize: 10,
    isLoading: false,
    isError: false,
    marcarLidaNaTela: vi.fn(),
    recarregar: vi.fn(),
    goToPage: vi.fn(),
    setPageSize: vi.fn(),
  }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const escrita =
    (operacao: string) => (_dados?: unknown, opcoes?: unknown) => {
      // `delete({ count })` recebe as opcoes no primeiro argumento.
      banco.chamadas.push({
        operacao,
        opcoes: operacao === "delete" ? _dados : opcoes,
      });
      return { eq: () => Promise.resolve(banco.resultado) };
    };
  return {
    supabase: {
      from: () => ({ update: escrita("update"), delete: escrita("delete") }),
      auth: { getUser: () => Promise.resolve({ data: { user: null } }) },
    },
  };
});

import Notificacoes from "./Notificacoes";

beforeEach(() => {
  vi.clearAllMocks();
  banco.resultado = { error: null, count: 1 };
  banco.chamadas = [];
});

afterEach(cleanup);

function montar() {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <ConfirmProvider>
        <MemoryRouter>
          <Notificacoes />
        </MemoryRouter>
      </ConfirmProvider>
    </QueryClientProvider>,
  );
}

async function excluirPrimeira() {
  const linha = (await screen.findByText("Coleta atrasada")).closest(
    ".card-interactive",
  ) as HTMLElement;
  const botoes = within(linha).getAllByRole("button");
  fireEvent.click(botoes[botoes.length - 1]);
  fireEvent.click(await screen.findByRole("button", { name: /^Excluir$/ }));
}

describe("Notificacoes: escrita sem efeito nao vira sucesso", () => {
  it("excluir: zero linhas afetadas nao avisa 'Excluida!'", async () => {
    banco.resultado = { error: null, count: 0 };
    montar();
    await excluirPrimeira();

    await waitFor(() =>
      expect(banco.chamadas.some((c) => c.operacao === "delete")).toBe(true),
    );
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastError.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(banco.chamadas[0].opcoes).toEqual({ count: "exact" });
  });

  it("excluir: linha apagada continua avisando sucesso", async () => {
    montar();
    await excluirPrimeira();

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Excluída!"));
    expect(toastError).not.toHaveBeenCalled();
  });

  it("marcar como lida: zero linhas afetadas avisa erro", async () => {
    banco.resultado = { error: null, count: 0 };
    montar();
    fireEvent.click(await screen.findByText("Coleta atrasada"));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastError.mock.calls[0][0]).toContain("nada foi alterado");
    expect(banco.chamadas[0]).toEqual({
      operacao: "update",
      opcoes: { count: "exact" },
    });
  });
});
