import { ReactNode, Suspense, lazy, useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { Header } from "./Header";
import { MobileBottomNav } from "./MobileBottomNav";
import { MobileQuickActions } from "./MobileQuickActions";
import { MenuLateralCelular } from "./MenuLateralCelular";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { ScrollRestoration } from "@/components/common/ScrollRestoration";
import { ScrollToTop } from "@/components/common/ScrollToTop";
import { PageSkeleton } from "@/components/ui/skeletons";
import { WidgetErrorBoundary } from "@/components/common/WidgetErrorBoundary";
import { SkipLinks } from "@/components/accessibility/SkipLinks";
import { OfflineBanner } from "@/components/pwa/OfflineBanner";
import { DrenarFilaOffline } from "@/components/pwa/DrenarFilaOffline";
import { LevelUpModal } from "@/components/gamification/LevelUpModal";
import { useUserPreferences } from "@/features/preferences";
import { useGestoBordaEsquerda } from "@/hooks/ui/useGestoBordaEsquerda";
import { usePerformanceMonitor } from "@/hooks/analytics/usePerformanceMonitor";
import { useOnboarding } from "@/hooks/ui/useOnboarding";
import { setMuted } from "@/utils/celebrationSounds";

const OnboardingWizard = lazy(() =>
  import("@/components/onboarding/OnboardingWizard").then((m) => ({
    default: m.OnboardingWizard,
  })),
);
const OnboardingProgress = lazy(() =>
  import("@/components/onboarding/OnboardingProgress").then((m) => ({
    default: m.OnboardingProgress,
  })),
);
const OnboardingChecklist = lazy(() =>
  import("@/components/onboarding/OnboardingChecklist").then((m) => ({
    default: m.OnboardingChecklist,
  })),
);
const BrowserNotificationPrompt = lazy(() =>
  import("@/components/notifications/BrowserNotificationPrompt").then((m) => ({
    default: m.BrowserNotificationPrompt,
  })),
);
const AvisosDoNavegador = lazy(() =>
  import("@/components/notifications/AvisosDoNavegador").then((m) => ({
    default: m.AvisosDoNavegador,
  })),
);
const KeyboardShortcutsHelp = lazy(() =>
  import("@/components/common/KeyboardShortcutsHelp").then((m) => ({
    default: m.KeyboardShortcutsHelp,
  })),
);
const InstallPrompt = lazy(() =>
  import("@/components/pwa/InstallPrompt").then((m) => ({
    default: m.InstallPrompt,
  })),
);
const UpdatePrompt = lazy(() =>
  import("@/components/pwa/UpdatePrompt").then((m) => ({
    default: m.UpdatePrompt,
  })),
);

interface MainLayoutProps {
  /**
   * Etapas 008-010: o shell virou rota pai e recebe a tela pela `<Outlet />`.
   * `children` continua aceito para quem monta o layout direto (testes e telas
   * avulsas) — nesse caso nao ha `<Outlet />` para renderizar.
   */
  children?: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  // Applies global styles and classes based on stored preferences
  const { preferences } = useUserPreferences();
  const efeitosSonoros = preferences.gamification.soundEffects;
  useEffect(() => setMuted(!efeitosSonoros), [efeitosSonoros]);
  // Etapa 163: deslizar da borda esquerda abre o mesmo menu do botao.
  const [menuCelularAberto, setMenuCelularAberto] = useState(false);
  useGestoBordaEsquerda(() => setMenuCelularAberto(true));
  usePerformanceMonitor();
  const { reabrirOnboarding } = useOnboarding();

  return (
    <div className="flex min-h-screen w-full bg-background">
      <SkipLinks />
      <OfflineBanner />
      <DrenarFilaOffline />
      <ScrollRestoration />

      <aside
        className="hidden md:block"
        aria-label="Navegação principal"
        id="main-navigation"
        tabIndex={-1}
      >
        <AppSidebar reabrirOnboarding={reabrirOnboarding} />
      </aside>

      <div className="flex flex-col flex-1 overflow-hidden">
        <Header />
        <div className="flex-1 flex overflow-hidden">
          <main
            id="main-content"
            className="flex-1 overflow-y-auto p-4 md:p-8 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8 scroll-smooth overscroll-contain bg-gradient-to-tr from-background via-background to-primary/5"
            tabIndex={-1}
            role="main"
            aria-label="Conteúdo principal"
          >
            <div className="max-w-[1600px] mx-auto w-full min-h-full flex flex-col">
              {/* Etapa 058: o wrapper e div, nao nav -- o <Breadcrumbs> ja traz o
                landmark (nav aria-label="Breadcrumb"); dois navs aninhados
                fazem o leitor de tela anunciar a mesma regiao duas vezes. */}
              <div className="flex items-center gap-4 mb-8 animate-in fade-in slide-in-from-left-4 duration-500 ease-out-expo">
                <Breadcrumbs className="flex-1" />
              </div>

              <Suspense fallback={null}>
                <OnboardingProgress variant="full" className="mb-6" />
              </Suspense>

              <div className="flex-1 h-full">
                <WidgetErrorBoundary widgetName="MainLayout Content">
                  <Suspense fallback={<PageSkeleton />}>
                    {children ?? <Outlet />}
                  </Suspense>
                </WidgetErrorBoundary>
              </div>
            </div>
          </main>
        </div>
      </div>

      <MobileBottomNav />
      <MenuLateralCelular
        aberto={menuCelularAberto}
        onAbrirChange={setMenuCelularAberto}
      />
      <MobileQuickActions />
      <LevelUpModal />
      <ScrollToTop />

      <Suspense fallback={null}>
        <InstallPrompt />
        <UpdatePrompt />
        <BrowserNotificationPrompt />
        <AvisosDoNavegador />
        <KeyboardShortcutsHelp />
        <OnboardingWizard />
        {/* Etapa 102 do plano de UX: o checklist era o unico passo do
            onboarding que ficava so como export. Fica ao lado do assistente
            e some sozinho quando o usuario conclui ou dispensa. */}
        <OnboardingChecklist />
      </Suspense>
    </div>
  );
}
