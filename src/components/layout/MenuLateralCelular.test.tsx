import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { MenuLateralCelular } from "./MenuLateralCelular";

vi.mock("@/hooks/common/useLocalStorage", () => ({
  useLocalStorage: () => [false, vi.fn()],
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: false }),
}));
vi.mock("@/hooks/data/usePrefetch", () => ({
  usePrefetch: () => ({ prefetch: vi.fn() }),
}));
vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({
    userLevel: null,
    levelProgress: { currentLevel: 1, progress: 0, currentLevelXP: 0, nextLevelXP: 100 },
  }),
}));

function montar(aberto: boolean) {
  return render(
    <MemoryRouter>
      <MenuLateralCelular aberto={aberto} onAbrirChange={() => {}} />
    </MemoryRouter>,
  );
}

describe("MenuLateralCelular", () => {
  it("nao mostra o menu quando fechado", () => {
    montar(false);
    expect(screen.queryByText("Menu de navegação")).toBeNull();
  });

  it("abre com o titulo de navegacao acessivel", async () => {
    montar(true);
    expect(await screen.findByText("Menu de navegação")).toBeTruthy();
  });
});
