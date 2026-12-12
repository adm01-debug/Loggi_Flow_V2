import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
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

function montar(rota = "/") {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <AppSidebar />
    </MemoryRouter>,
  );
}

function IrPara() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate("/coletas")}>
      ir para coletas
    </button>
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

/**
 * Etapa 017 do plano de UX: a secao dona da rota abre sozinha e o item ativo
 * anuncia `aria-current="page"`. Antes a secao era decidida so no primeiro
 * render, entao chegar por link direto ou pela busca deixava a secao fechada.
 */
describe("AppSidebar — etapa 017 (secao e item ativo)", () => {
  const secaoDeColetas = menuSections.find((secao) =>
    secao.items.some((item) => item.url === "/coletas"),
  )!;

  it("abre a secao da rota aberta por link direto", () => {
    colapsada.valor = false;
    montar("/coletas");
    const gatilho = screen.getByRole("button", { name: new RegExp(secaoDeColetas.title) });
    expect(gatilho.getAttribute("aria-expanded")).toBe("true");
  });

  it("acompanha a navegacao e abre a secao de destino", () => {
    colapsada.valor = false;
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppSidebar />
        <IrPara />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "ir para coletas" }));
    const gatilho = screen.getByRole("button", { name: new RegExp(secaoDeColetas.title) });
    expect(gatilho.getAttribute("aria-expanded")).toBe("true");
  });

  it("marca o item ativo com aria-current e um so", () => {
    colapsada.valor = false;
    const { container } = montar("/coletas");
    const ativos = container.querySelectorAll('[aria-current="page"]');
    expect(ativos).toHaveLength(1);
    expect(ativos[0].getAttribute("href")).toBe("/coletas");
  });
});
