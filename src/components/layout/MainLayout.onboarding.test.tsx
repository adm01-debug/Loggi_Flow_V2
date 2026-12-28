/**
 * O checklist de configuracao inicial (`OnboardingChecklist`) existia so como
 * export em `components/onboarding/index.ts` — nenhuma tela o montava. Aqui a
 * garantia e que o `MainLayout` o desenha junto do assistente de onboarding.
 */
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/features/preferences", () => ({
  useUserPreferences: () => ({ preferences: { gamification: {} } }),
}));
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
vi.mock("@/components/notifications/BrowserNotificationPrompt", () => ({
  BrowserNotificationPrompt: () => <div data-testid="prompt-notificacao" />,
}));
vi.mock("@/components/notifications/AvisosDoNavegador", () => ({
  AvisosDoNavegador: () => <div data-testid="avisos-do-navegador" />,
}));
vi.mock("@/components/pwa/InstallPrompt", () => ({
  InstallPrompt: () => <div data-testid="instalar" />,
}));
vi.mock("@/components/pwa/UpdatePrompt", () => ({
  UpdatePrompt: () => <div data-testid="atualizar" />,
}));
vi.mock("@/components/accessibility/KeyboardShortcutsHelp", () => ({
  KeyboardShortcutsHelp: () => <div data-testid="atalhos-teclado" />,
}));
vi.mock("@/components/onboarding/OnboardingWizard", () => ({
  OnboardingWizard: () => <div data-testid="assistente" />,
}));
vi.mock("@/components/onboarding/OnboardingProgress", () => ({
  OnboardingProgress: () => <div data-testid="progresso" />,
}));
vi.mock("@/components/onboarding/OnboardingChecklist", () => ({
  OnboardingChecklist: () => <div data-testid="checklist" />,
}));

import { MainLayout } from "@/components/layout/MainLayout";

describe("MainLayout - onboarding completo (etapa 102)", () => {
  it("monta o checklist junto do assistente de onboarding", async () => {
    render(
      <MemoryRouter initialEntries={["/pagina"]}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/pagina" element={<p>tela-da-rota</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId("checklist")).toBeInTheDocument();
    expect(await screen.findByTestId("assistente")).toBeInTheDocument();
  });

  it("monta os avisos do navegador em toda tela interna", async () => {
    render(
      <MemoryRouter>
        <MainLayout />
      </MemoryRouter>,
    );

    expect(
      await screen.findByTestId("avisos-do-navegador"),
    ).toBeInTheDocument();
  });
});
