/**
 * Etapa E013: o deslize da borda esquerda abre so o menu. Antes, um segundo
 * ouvinte escutava o mesmo toque e voltava de tela.
 */
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/features/preferences", () => ({
  useUserPreferences: () => ({ preferences: { gamification: {} } }),
}));
vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/hooks/analytics/usePerformanceMonitor", () => ({
  usePerformanceMonitor: () => {},
}));
vi.mock("@/hooks/ui/useOnboarding", () => ({
  useOnboarding: () => ({ reabrirOnboarding: () => {} }),
}));
vi.mock("@/components/layout/AppSidebar", () => ({ AppSidebar: () => null }));
vi.mock("@/components/layout/Header", () => ({ Header: () => null }));
vi.mock("@/components/layout/MobileBottomNav", () => ({
  MobileBottomNav: () => null,
}));
vi.mock("@/components/layout/MobileQuickActions", () => ({
  MobileQuickActions: () => null,
}));
vi.mock("@/components/layout/MenuLateralCelular", () => ({
  MenuLateralCelular: ({ aberto }: { aberto?: boolean }) => (
    <div data-testid="menu-celular">{aberto ? "aberto" : "fechado"}</div>
  ),
}));
vi.mock("@/components/common/Breadcrumbs", () => ({ Breadcrumbs: () => null }));
vi.mock("@/components/common/ScrollRestoration", () => ({
  ScrollRestoration: () => null,
}));
vi.mock("@/components/common/ScrollToTop", () => ({ ScrollToTop: () => null }));
vi.mock("@/components/accessibility/SkipLinks", () => ({
  SkipLinks: () => null,
}));
vi.mock("@/components/pwa/OfflineBanner", () => ({
  OfflineBanner: () => null,
}));
vi.mock("@/components/pwa/DrenarFilaOffline", () => ({
  DrenarFilaOffline: () => null,
}));
vi.mock("@/components/gamification/LevelUpModal", () => ({
  LevelUpModal: () => null,
}));

import { MainLayout } from "@/components/layout/MainLayout";

function Rota() {
  return <p data-testid="rota">{useLocation().pathname}</p>;
}

function toque(tipo: "touchstart" | "touchend", x: number, y: number) {
  const evento = new Event(tipo, { bubbles: true });
  Object.defineProperty(evento, "touches", {
    value: tipo === "touchstart" ? [{ clientX: x, clientY: y }] : [],
  });
  Object.defineProperty(evento, "changedTouches", {
    value: [{ clientX: x, clientY: y }],
  });
  act(() => {
    document.body.dispatchEvent(evento);
  });
}

describe("MainLayout — gesto da borda esquerda (E013)", () => {
  it("abre o menu e mantem a tela em que a pessoa estava", () => {
    render(
      <MemoryRouter initialEntries={["/envios", "/coletas"]} initialIndex={1}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="*" element={<Rota />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("rota").textContent).toBe("/coletas");

    toque("touchstart", 4, 300);
    toque("touchend", 240, 302);

    expect(screen.getByTestId("menu-celular").textContent).toBe("aberto");
    expect(screen.getByTestId("rota").textContent).toBe("/coletas");
  });
});
