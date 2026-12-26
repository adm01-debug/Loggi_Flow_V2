import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/features/preferences", () => ({ useUserPreferences: () => ({}) }));
vi.mock("@/hooks/ui/useTouchGestures", () => ({ useTouchGestures: () => {} }));
vi.mock("@/hooks/ui/useGestoBordaEsquerda", () => ({
  useGestoBordaEsquerda: () => {},
}));
vi.mock("@/hooks/analytics/usePerformanceMonitor", () => ({
  usePerformanceMonitor: () => {},
}));
vi.mock("@/hooks/ui/useOnboarding", () => ({
  useOnboarding: () => ({ reabrirOnboarding: () => {} }),
}));
vi.mock("@/components/layout/AppSidebar", () => ({
  AppSidebar: () => <div data-testid="sidebar" />,
}));
vi.mock("@/components/layout/Header", () => ({
  Header: () => <div data-testid="header" />,
}));
vi.mock("@/components/layout/MobileBottomNav", () => ({
  MobileBottomNav: () => <div data-testid="menu-inferior" />,
}));
vi.mock("@/components/layout/MobileQuickActions", () => ({
  MobileQuickActions: () => <div data-testid="acoes-rapidas" />,
}));
vi.mock("@/components/layout/MenuLateralCelular", () => ({
  MenuLateralCelular: () => <div data-testid="menu-celular" />,
}));
vi.mock("@/components/common/Breadcrumbs", () => ({
  Breadcrumbs: () => <div data-testid="trilha" />,
}));
vi.mock("@/components/common/ScrollRestoration", () => ({
  ScrollRestoration: () => <div data-testid="restauracao" />,
}));
vi.mock("@/components/common/ScrollToTop", () => ({
  ScrollToTop: () => <div data-testid="topo" />,
}));
vi.mock("@/components/accessibility/SkipLinks", () => ({
  SkipLinks: () => <div data-testid="atalhos" />,
}));
vi.mock("@/components/pwa/OfflineBanner", () => ({
  OfflineBanner: () => <div data-testid="offline" />,
}));
vi.mock("@/components/gamification/LevelUpModal", () => ({
  LevelUpModal: () => <div data-testid="nivel" />,
}));

import { MainLayout } from "@/components/layout/MainLayout";

function montar(filhos?: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={["/pagina"]}>
      <Routes>
        <Route element={<MainLayout>{filhos}</MainLayout>}>
          <Route path="/pagina" element={<p>tela-da-rota</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("MainLayout como rota pai (etapas 008-010)", () => {
  it("sem children entrega a tela da rota filha pelo Outlet", () => {
    montar();
    expect(screen.getByText("tela-da-rota")).toBeTruthy();
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.getByTestId("sidebar")).toBeTruthy();
  });

  it("com children continua entregando o conteudo avulso", () => {
    montar(<p>conteudo-avulso</p>);
    expect(screen.getByText("conteudo-avulso")).toBeTruthy();
    expect(screen.queryByText("tela-da-rota")).toBeNull();
  });
});
