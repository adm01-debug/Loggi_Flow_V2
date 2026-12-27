import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/test/renderWithQuery";

// A edge `lgpd-erase-user` (direito ao esquecimento, exige papel admin) nao
// tinha nenhuma chamada em `src/`: o titular so era atendido por requisicao
// manual na API. Estes testes fixam a acao na tela de usuarios, a confirmacao
// com o e-mail digitado e o bloqueio de apagar a si mesmo.

const { invokeMock } = vi.hoisted(() => ({
  invokeMock: vi
    .fn()
    .mockResolvedValue({ data: { message: "ok" }, error: null }),
}));

const PERFIS = [
  {
    id: "u-2",
    email: "titular@exemplo.com",
    full_name: "Titular Teste",
    avatar_url: null,
    cargo: "Operador",
    created_at: "2026-01-02T00:00:00Z",
  },
  {
    id: "u-1",
    email: "admin@exemplo.com",
    full_name: "Admin Logado",
    avatar_url: null,
    cargo: "Gestor",
    created_at: "2026-01-01T00:00:00Z",
  },
];

vi.mock("@/integrations/supabase/client", () => {
  // Cadeia achatada: o encadeamento do supabase-js em literais aninhados
  // estoura o limite de aninhamento do lint.
  const perfis = () => Promise.resolve({ data: PERFIS, error: null });
  const papeis = () =>
    Promise.resolve({ data: [{ user_id: "u-1", role: "admin" }], error: null });
  const from = (tabela: string) => {
    if (tabela === "profiles") {
      return { select: () => ({ order: perfis }) };
    }
    return { select: papeis, upsert: () => Promise.resolve({ error: null }) };
  };
  return { supabase: { from } };
});

vi.mock("@/lib/edgeClient", () => ({ invokeEdge: invokeMock }));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    isAdmin: true,
    user: { id: "u-1", email: "admin@exemplo.com" },
    session: { access_token: "token-admin" },
  }),
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

import GerenciamentoUsuarios from "./GerenciamentoUsuarios";

function renderPagina() {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <GerenciamentoUsuarios />
    </QueryClientProvider>,
  );
}

describe("GerenciamentoUsuarios — apagamento LGPD", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invokeMock.mockResolvedValue({ message: "ok" });
  });

  it("so chama a edge depois do e-mail do titular ser digitado", async () => {
    renderPagina();

    const botoes = await screen.findAllByRole("button", {
      name: /apagar dados \(lgpd\)/i,
    });
    const doTitular = botoes.find(
      (b) => !(b as HTMLButtonElement).disabled,
    ) as HTMLButtonElement;
    fireEvent.click(doTitular);

    const confirmar = await screen.findByRole("button", {
      name: /apagar em definitivo/i,
    });
    expect(confirmar).toBeDisabled();
    expect(invokeMock).not.toHaveBeenCalled();

    fireEvent.change(
      screen.getByPlaceholderText(/digite "titular@exemplo.com"/i),
      { target: { value: "titular@exemplo.com" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /apagar em definitivo/i }),
    );

    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    expect(invokeMock.mock.calls[0][0]).toBe("lgpd-erase-user");
    expect(invokeMock.mock.calls[0][1]).toMatchObject({
      userId: "u-2",
      confirm: true,
    });
  });

  it("nao deixa o admin apagar os proprios dados", async () => {
    renderPagina();

    await screen.findByText("Admin Logado");
    const linhaAdmin = screen.getByText("Admin Logado").closest("tr");
    const botao = linhaAdmin?.querySelector(
      'button[title*="seus próprios dados"]',
    );
    expect(botao).toBeTruthy();
    expect(botao).toBeDisabled();
  });
});
