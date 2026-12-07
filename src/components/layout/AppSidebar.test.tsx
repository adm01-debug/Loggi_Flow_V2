import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { menuSections } from "./menuSections";

const colapsada = vi.hoisted(() => ({ valor: false }));

vi.mock("@/hooks/common/useLocalStorage", () => ({
  useLocalStorage: () => [colapsada.valor, vi.fn()],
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

function montar() {
  return render(
    <MemoryRouter>
      <AppSidebar />
    </MemoryRouter>,
  );
}

describe("AppSidebar — etapa 140", () => {
  it("o botao de recolher vem antes de todo o menu na ordem de tabulacao", () => {
    colapsada.valor = false;
    const { container } = montar();
    const recolher = screen.getByRole("button", { name: "Recolher menu" });
    const primeiroLink = container.querySelector("nav a[href]")!;
    expect(
      recolher.compareDocumentPosition(primeiroLink) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("recolhida, cada item do menu tem nome acessivel", () => {
    colapsada.valor = true;
    montar();
    const secao = menuSections[0];
    expect(screen.getByRole("button", { name: secao.title })).toBeTruthy();
    for (const item of secao.items) {
      expect(screen.getAllByRole("link", { name: item.title }).length).toBeGreaterThan(0);
    }
  });

  it("recolhida, o botao anuncia o estado e controla o menu", () => {
    colapsada.valor = true;
    montar();
    const expandir = screen.getByRole("button", { name: "Expandir menu" });
    expect(expandir.getAttribute("aria-expanded")).toBe("false");
    expect(expandir.getAttribute("aria-controls")).toBe("sidebar-menu");
    expect(document.getElementById("sidebar-menu")).toBeTruthy();
  });
});
