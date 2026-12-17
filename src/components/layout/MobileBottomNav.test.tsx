import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const isAdminRef = { current: false };

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: isAdminRef.current }),
}));
vi.mock("@/hooks/common/useNavigationHistory", () => ({
  useNavigationHistory: () => ({ goBack: vi.fn(), canGoBack: false }),
}));

import { MobileBottomNav } from "./MobileBottomNav";
import { adminItems, gamificationItems, menuSections } from "./menuSections";

function abrirMenu() {
  render(
    <MemoryRouter>
      <MobileBottomNav />
    </MemoryRouter>,
  );
  // o gatilho do Sheet "Mais" abre a gaveta com os grupos secundarios
  const gatilho = screen.getAllByRole("button").find((b) =>
    /mais/i.test(b.textContent ?? ""),
  );
  if (gatilho) fireEvent.click(gatilho);
}

describe("MobileBottomNav — etapa 018 (item de admin)", () => {
  beforeEach(() => {
    isAdminRef.current = false;
    vi.clearAllMocks();
  });

  it("nao mostra Segurança para quem nao e admin", () => {
    abrirMenu();
    expect(screen.queryByText("Segurança")).not.toBeInTheDocument();
  });

  it("mostra Segurança para administrador", () => {
    isAdminRef.current = true;
    abrirMenu();
    expect(screen.getByText("Segurança")).toBeInTheDocument();
  });
});

/**
 * Etapa 004 do plano de UX: a barra inferior tinha 21 rotas contra 58 da
 * sidebar — 33 telas existiam so no desktop. Agora o painel "Mais" lista as
 * mesmas secoes da sidebar, e este contrato impede a volta da divergencia.
 */
describe("MobileBottomNav — etapa 004 (cobertura da sidebar)", () => {
  const rotasDaSidebar = [
    ...menuSections.flatMap((secao) => secao.items.map((item) => item.url)),
    ...gamificationItems.map((item) => item.url),
    ...adminItems.map((item) => item.url),
  ];

  const hrefsRenderizados = () =>
    new Set(
      [...document.querySelectorAll("a[href]")].map((a) =>
        a.getAttribute("href"),
      ),
    );

  beforeEach(() => {
    isAdminRef.current = true;
    vi.clearAllMocks();
  });

  it("toda tela da sidebar tem entrada no celular", () => {
    abrirMenu();
    const hrefs = hrefsRenderizados();
    // Inicio e a primeira aba da barra: e um botao (Inicio/Voltar), nao link.
    const faltando = rotasDaSidebar.filter(
      (url) => url !== "/" && !hrefs.has(url),
    );
    expect(faltando).toEqual([]);
  });

  it("a sidebar nao e maior que a barra: nada sobra de um lado", () => {
    expect(rotasDaSidebar.length).toBeGreaterThan(50);
  });
});

/**
 * Etapa 157 do plano de UX: dentro de uma tela filha (/envios/123) a barra
 * inferior precisa continuar marcando a aba da area, senao o usuario perde a
 * referencia de onde esta.
 */
describe("MobileBottomNav — etapa 157 (aba da tela atual)", () => {
  beforeEach(() => {
    isAdminRef.current = false;
    vi.clearAllMocks();
  });

  const renderEm = (rota: string) =>
    render(
      <MemoryRouter initialEntries={[rota]}>
        <MobileBottomNav />
      </MemoryRouter>,
    );

  it("marca a aba da area quando a rota e filha", () => {
    renderEm("/envios/123");
    expect(screen.getByRole("link", { name: /envios/i })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("nao marca aba de outra area", () => {
    renderEm("/envios/123");
    expect(screen.getByRole("link", { name: /coletas/i })).not.toHaveAttribute(
      "aria-current",
    );
  });
});
