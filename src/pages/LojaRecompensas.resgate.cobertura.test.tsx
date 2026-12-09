import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";

const h = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  auth: { user: { id: "user-1" } as { id: string } | null, isAdmin: false },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: h.rpcMock, from: h.fromMock },
}));
vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => h.auth }));
vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({
    userLevel: { coins: 500 },
    gamificacaoAtiva: true,
  }),
}));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("sonner", () => ({
  toast: { success: h.toastSuccess, error: h.toastError },
}));

import LojaRecompensas from "./LojaRecompensas";

const ITEM = {
  id: "r1",
  name: "Café premium",
  description: "Um café",
  coins_cost: 100,
  category: "alimentacao",
  icon: "Coffee",
  rarity: "common",
  available: true,
  stock: 5,
};

function renderLoja() {
  const client = makeQueryClient();
  const spy = vi.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <LojaRecompensas />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { spy };
}

async function abrirDialogo() {
  fireEvent.click(await screen.findByRole("button", { name: "Resgatar" }));
  return screen.findByRole("button", { name: "Confirmar" });
}

beforeEach(() => {
  vi.clearAllMocks();
  h.auth = { user: { id: "user-1" }, isAdmin: false };
  const chain = { select: vi.fn(), order: vi.fn() };
  chain.select.mockReturnValue(chain);
  chain.order.mockResolvedValue({ data: [ITEM], error: null });
  h.fromMock.mockReturnValue(chain);
});

describe("LojaRecompensas — dialogo e resgate (ramos adicionais)", () => {
  it("o dialogo mostra item e preco e Cancelar fecha sem resgatar", async () => {
    renderLoja();
    await abrirDialogo();
    expect(screen.getByText("Confirmar Resgate")).toBeInTheDocument();
    expect(
      screen.getByText(/Deseja resgatar Café premium por\s+100 moedas\?/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() =>
      expect(screen.queryByText("Confirmar Resgate")).toBeNull(),
    );
    expect(h.rpcMock).not.toHaveBeenCalled();
  });

  it("resgate com sucesso invalida saldo, catalogo e historico e fecha o dialogo", async () => {
    h.rpcMock.mockResolvedValue({
      data: { success: true, coins_spent: 100 },
      error: null,
    });
    const { spy } = renderLoja();
    fireEvent.click(await abrirDialogo());
    await waitFor(() =>
      expect(h.toastSuccess).toHaveBeenCalledWith(
        "Café premium resgatado! -100 moedas",
      ),
    );
    const chaves = spy.mock.calls.map((c) => c[0]?.queryKey);
    expect(chaves).toEqual(
      expect.arrayContaining([
        ["userLevel", "user-1"],
        ["reward_items"],
        ["reward-purchases", "user-1"],
        ["reward-items"],
      ]),
    );
    await waitFor(() =>
      expect(screen.queryByText("Confirmar Resgate")).toBeNull(),
    );
  });

  it("usuario nao autenticado recebe erro e nada e chamado no banco", async () => {
    h.auth = { user: null, isAdmin: false };
    renderLoja();
    fireEvent.click(await abrirDialogo());
    await waitFor(() =>
      expect(h.toastError).toHaveBeenCalledWith("Não autenticado"),
    );
    expect(h.rpcMock).not.toHaveBeenCalled();
  });

  it("erro do banco sem codigo mostra a mensagem original", async () => {
    h.rpcMock.mockResolvedValue({
      data: null,
      error: { message: "estoque esgotado" },
    });
    renderLoja();
    fireEvent.click(await abrirDialogo());
    await waitFor(() =>
      expect(h.toastError).toHaveBeenCalledWith("estoque esgotado"),
    );
  });

  it("erro do banco sem codigo nem mensagem usa o texto padrao", async () => {
    h.rpcMock.mockResolvedValue({ data: null, error: {} });
    renderLoja();
    fireEvent.click(await abrirDialogo());
    await waitFor(() =>
      expect(h.toastError).toHaveBeenCalledWith(
        "Não foi possível concluir o resgate.",
      ),
    );
  });

  it("resposta sem sucesso e sem texto usa 'Erro ao resgatar'", async () => {
    h.rpcMock.mockResolvedValue({ data: { success: false }, error: null });
    renderLoja();
    fireEvent.click(await abrirDialogo());
    await waitFor(() =>
      expect(h.toastError).toHaveBeenCalledWith("Erro ao resgatar"),
    );
    expect(h.toastSuccess).not.toHaveBeenCalled();
  });

  it("durante o resgate o botao Confirmar fica desabilitado", async () => {
    h.rpcMock.mockReturnValue(new Promise(() => undefined));
    renderLoja();
    const confirmar = await abrirDialogo();
    fireEvent.click(confirmar);
    await waitFor(() => expect(confirmar).toBeDisabled());
    expect(h.rpcMock).toHaveBeenCalledTimes(1);
  });
});
