import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RewardDeliveryManager } from "./RewardDeliveryManager";

const mocks = vi.hoisted(() => ({
  isAdmin: true,
  hook: {} as Record<string, unknown>,
  mutate: vi.fn(),
  habilitado: undefined as boolean | undefined,
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: mocks.isAdmin }),
}));
vi.mock("@/hooks/gamification/useRewardDeliveries", () => ({
  useRewardDeliveries: (enabled: boolean) => {
    mocks.habilitado = enabled;
    return mocks.hook;
  },
}));

const pendente = {
  id: "a",
  coins_spent: 50,
  status: "purchased",
  created_at: "2026-12-01T10:00:00Z",
  redeemed_at: null,
  delivery_note: null,
  reward_item: { name: "Caneca" },
  comprador: "Maria",
  entregador: null,
};

describe("RewardDeliveryManager", () => {
  beforeEach(() => {
    mocks.isAdmin = true;
    mocks.mutate.mockReset();
    mocks.hook = {
      pendentes: [pendente],
      entregues: [],
      isLoading: false,
      isError: false,
      error: null,
      marcarEntregue: { mutate: mocks.mutate, isPending: false },
    };
  });

  it("não admin vê aviso e o hook fica desabilitado", () => {
    mocks.isAdmin = false;
    render(<RewardDeliveryManager />);
    expect(screen.getByText(/Apenas administradores/)).toBeTruthy();
    expect(mocks.habilitado).toBe(false);
    expect(screen.queryByText("Marcar como entregue")).toBeNull();
  });

  it("mostra erro de carregamento", () => {
    mocks.hook = { ...mocks.hook, isError: true, error: { message: "falhou" } };
    render(<RewardDeliveryManager />);
    expect(screen.getByText(/falhou/)).toBeTruthy();
  });

  it("estado vazio de pendentes", () => {
    mocks.hook = { ...mocks.hook, pendentes: [] };
    render(<RewardDeliveryManager />);
    expect(screen.getByText("Nenhum prêmio aguardando entrega")).toBeTruthy();
  });

  it("confirma a entrega com a observação digitada", () => {
    render(<RewardDeliveryManager />);
    fireEvent.click(screen.getByText("Marcar como entregue"));
    fireEvent.change(screen.getByLabelText("Observação da entrega"), {
      target: { value: "na recepção" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar entrega" }));
    expect(mocks.mutate).toHaveBeenCalledWith(
      { id: "a", observacao: "na recepção" },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });
});
