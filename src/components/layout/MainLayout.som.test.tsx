/**
 * A chave "Efeitos Sonoros" era salva e nada silenciava os sons. O painel e o
 * shell usam instancias diferentes de `useUserPreferences`; a troca tem de
 * chegar ao modulo de som sem recarregar a pagina.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const estado = { efeitosNoBanco: true };

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              ui_preferences: {
                gamification: { soundEffects: estado.efeitosNoBanco },
              },
            },
            error: null,
          }),
        }),
      }),
      upsert: async () => ({ error: null }),
    }),
    channel: () => {
      const canal = { on: () => canal, subscribe: () => canal };
      return canal;
    },
    removeChannel: () => {},
  },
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
vi.mock("@/components/layout/AppSidebar", () => ({ AppSidebar: () => null }));
vi.mock("@/components/layout/Header", () => ({ Header: () => null }));
vi.mock("@/components/layout/MobileBottomNav", () => ({
  MobileBottomNav: () => null,
}));
vi.mock("@/components/layout/MobileQuickActions", () => ({
  MobileQuickActions: () => null,
}));
vi.mock("@/components/layout/MenuLateralCelular", () => ({
  MenuLateralCelular: () => null,
}));
vi.mock("@/components/common/Breadcrumbs", () => ({
  Breadcrumbs: () => null,
}));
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
vi.mock("@/components/notifications/BrowserNotificationPrompt", () => ({
  BrowserNotificationPrompt: () => null,
}));
vi.mock("@/components/pwa/InstallPrompt", () => ({
  InstallPrompt: () => null,
}));
vi.mock("@/components/pwa/UpdatePrompt", () => ({ UpdatePrompt: () => null }));
vi.mock("@/components/common/KeyboardShortcutsHelp", () => ({
  KeyboardShortcutsHelp: () => null,
}));
vi.mock("@/components/onboarding/OnboardingWizard", () => ({
  OnboardingWizard: () => null,
}));
vi.mock("@/components/onboarding/OnboardingProgress", () => ({
  OnboardingProgress: () => null,
}));
vi.mock("@/components/onboarding/OnboardingChecklist", () => ({
  OnboardingChecklist: () => null,
}));

import { MainLayout } from "@/components/layout/MainLayout";
import { PreferencePanel } from "@/features/preferences/components/PreferencePanel";
import { isSoundEnabled, setMuted } from "@/utils/celebrationSounds";

function montar() {
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter>
        <MainLayout>
          <PreferencePanel />
        </MainLayout>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function chaveDeSom() {
  const linha = screen
    .getByText("Efeitos Sonoros")
    .closest("div.justify-between");
  return linha!.querySelector('[role="switch"]') as HTMLElement;
}

describe("MainLayout — chave Efeitos Sonoros", () => {
  beforeEach(() => {
    localStorage.clear();
    setMuted(false);
    estado.efeitosNoBanco = true;
  });

  it("entra mudo quando a conta salvou a chave desligada", async () => {
    estado.efeitosNoBanco = false;
    montar();
    await waitFor(() => expect(isSoundEnabled()).toBe(false));
  });

  it("desligar e religar no painel vale na hora, sem recarregar", async () => {
    montar();
    await waitFor(() =>
      expect(chaveDeSom().getAttribute("aria-checked")).toBe("true"),
    );
    expect(isSoundEnabled()).toBe(true);

    fireEvent.click(chaveDeSom());
    await waitFor(() => expect(isSoundEnabled()).toBe(false));

    fireEvent.click(chaveDeSom());
    await waitFor(() => expect(isSoundEnabled()).toBe(true));
  });
});
