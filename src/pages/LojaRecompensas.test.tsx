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

// Ficha docs/pendencias/08-04-loja-recompensas.md — o resgate chamava
// `purchase_reward(p_user_id, p_reward_item_id)`, que nao tem EXECUTE para
// `authenticated`. Estes testes fixam a forma segura da chamada (sem
// p_user_id, dono resolvido por auth.uid() no banco) e o tratamento honesto do
// erro de permissao enquanto a migration nao estiver aplicada.

const { rpcMock, fromMock, toastSuccess, toastError } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: rpcMock, from: fromMock },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "user-1" } }),
}));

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

vi.mock("@/components/rewards/RewardPurchaseHistory", () => ({
  RewardPurchaseHistory: () => <div data-testid="historico" />,
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

import LojaRecompensas from "./LojaRecompensas";

const itens = [
  {
    id: "r1",
    name: "Café premium",
    description: "Um café no ponto de apoio",
    coins_cost: 100,
    category: "alimentacao",
    icon: "Coffee",
    rarity: "common",
    available: true,
    stock: 5,
  },
  {
    id: "r2",
    name: "Camiseta oficial",
    description: "Camiseta da frota",
    coins_cost: 200,
    category: "vestuario",
    icon: "Shirt",
    rarity: "rare",
    available: true,
    stock: 0,
  },
];

function renderLoja() {
  return render(
    <MemoryRouter initialEntries={["/loja-recompensas"]}>
      <QueryClientProvider client={makeQueryClient()}>
        <LojaRecompensas />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

/** Abre o card do café (100 moedas, em estoque) e confirma o resgate. */
async function confirmarResgate() {
  const card = (await screen.findByText("Café premium")).closest(
    ".card-interactive",
  ) as HTMLElement;
  fireEvent.click(within(card).getByRole("button"));
  const confirmar = await screen.findByRole("button", { name: "Confirmar" });
  fireEvent.click(confirmar);
}

beforeEach(() => {
  vi.clearAllMocks();
  const chain = {
    select: vi.fn(),
    order: vi.fn(),
  };
  chain.select.mockReturnValue(chain);
  chain.order.mockResolvedValue({ data: itens, error: null });
  fromMock.mockReturnValue(chain);
});

describe("LojaRecompensas — resgate", () => {
  it("chama purchase_reward sem p_user_id (dono vem de auth.uid() no banco)", async () => {
    rpcMock.mockResolvedValue({
      data: { success: true, coins_spent: 100, remaining_coins: 400 },
      error: null,
    });

    renderLoja();
    await confirmarResgate();

    await waitFor(() => expect(rpcMock).toHaveBeenCalledTimes(1));
    expect(rpcMock).toHaveBeenCalledWith("purchase_reward", {
      p_reward_item_id: "r1",
    });
    expect(Object.keys(rpcMock.mock.calls[0][1])).not.toContain("p_user_id");
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith(
        "Café premium resgatado! -100 moedas",
      ),
    );
  });

  it("explica o erro de permissao em vez de mostrar o erro cru do Postgres", async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: {
        code: "42501",
        message: "permission denied for function purchase_reward",
      },
    });

    renderLoja();
    await confirmarResgate();

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toContain(
      "a liberação do resgate ainda não foi aplicada no banco",
    );
    expect(toastError.mock.calls[0][0]).not.toContain("permission denied");
    // A tela continua de pe: o catalogo segue na tela, sem tela branca.
    expect(screen.getByText("Café premium")).toBeInTheDocument();
  });

  it("explica a funcao ainda inexistente (PGRST202) sem debitar nada", async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: {
        code: "PGRST202",
        message:
          "Could not find the function public.purchase_reward(p_reward_item_id) in the schema cache",
      },
    });

    renderLoja();
    await confirmarResgate();

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toContain("Nenhuma moeda foi debitada");
  });

  it("mostra a mensagem de negocio quando falta saldo", async () => {
    rpcMock.mockResolvedValue({
      data: { success: false, error: "Moedas insuficientes" },
      error: null,
    });

    renderLoja();
    await confirmarResgate();

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Moedas insuficientes"),
    );
  });

  it("bloqueia o item sem estoque com rotulo proprio", async () => {
    rpcMock.mockResolvedValue({ data: { success: true }, error: null });

    renderLoja();

    const semEstoque = await screen.findByRole("button", {
      name: "Sem estoque",
    });
    expect(semEstoque).toBeDisabled();
    fireEvent.click(semEstoque);
    expect(rpcMock).not.toHaveBeenCalled();
  });
});
