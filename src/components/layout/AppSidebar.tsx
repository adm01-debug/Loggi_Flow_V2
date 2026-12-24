/* Etapa 147: o no recebe role/tabIndex/handler por spread (ACIONAVEL ou propsLinha),
   que o jsx-a11y nao consegue provar; o comportamento existe e esta testado. */
/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable max-lines */
import { useState, useCallback, useEffect, lazy, Suspense, memo } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Truck,
  ChevronLeft,
  ChevronRight,
  Shield,
  Bot,
  ChevronDown,
  Sparkles,
  Gamepad2,
  Cog,
  Star,
  Coins,
} from "lucide-react";

import { cn } from "@/lib/utils";
import {
  adminItems,
  gamificationItems,
  itensVisiveis,
  menuSections,
  type MenuSection,
} from "./menuSections";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/auth/useAuth";
import { registrarEventoNavegacao } from "@/lib/telemetriaNavegacao";
import { useLocalStorage } from "@/hooks/common/useLocalStorage";
import { useIsTablet } from "@/hooks/common/useMediaQuery";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
// Lazy-load AIAssistant - only needed when user opens the sheet
const AIAssistant = lazy(() =>
  import("@/components/ai/AIAssistant").then((m) => ({
    default: m.AIAssistant,
  })),
);
import { usePrefetch } from "@/hooks/data/usePrefetch";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useGamification } from "@/hooks/gamification/useGamification";
import { useMenuTeclado } from "@/hooks/ui/useMenuTeclado";
import { Progress } from "@/components/ui/progress";
import { ACIONAVEL, onKeyDownAcionavel } from "@/lib/cardAcionavel";

interface AppSidebarProps {
  /** Etapa 102: acao de reabrir o tour; injetada pelo MainLayout para a sidebar nao depender do provider. */
  reabrirOnboarding?: () => void;
}

export const AppSidebar = memo(function AppSidebar({ reabrirOnboarding }: AppSidebarProps = {}) {
  // Etapa 015 do plano de UX: recarregar mantem a sidebar como o usuario deixou.
  const [recolhidoPeloUsuario, setRecolhidoPeloUsuario] = useLocalStorage<boolean>(
    "sidebar-collapsed",
    false,
  );
  /* Etapa 165: entre 769px e 1024px a barra fica em modo icone por padrao; a
     preferencia salva continua valendo no desktop. */
  const isTablet = useIsTablet();
  const collapsed = recolhidoPeloUsuario || isTablet;
  const location = useLocation();
  const { isAdmin, user } = useAuth();
  const { prefetch } = usePrefetch();
  const { userLevel, levelProgress } = useGamification();

  // Secao dona da rota atual; "overview" quando a rota nao esta no menu.
  const secaoDaRota = (pathname: string) => {
    for (const section of menuSections) {
      if (section.items.some((item) => pathname === item.url)) {
        return section.id;
      }
    }
    return "overview";
  };

  // Assistente IA: a Sheet e controlada para o gatilho nao ser um <button>
  // dentro de outro <button> (nested-interactive reprovado pelo axe, etapa 160).
  const [assistenteAberto, setAssistenteAberto] = useState(false);

  // Exclusive accordion — only one section open at a time
  const [openSection, setOpenSection] = useState<string | null>(() =>
    secaoDaRota(location.pathname),
  );

  /* Etapa 017: chegar na tela por link direto, busca ou Voltar abre a secao
     dela — antes isso so valia no primeiro render, e a secao dona da rota
     ficava fechada depois de qualquer navegacao. */
  useEffect(() => {
    const secao = secaoDaRota(location.pathname);
    setOpenSection((atual) => (atual === secao ? atual : secao));
  }, [location.pathname]);

  const isActive = (path: string) => location.pathname === path;
  const isSectionActive = (section: MenuSection) =>
    section.items.some((item) => isActive(item.url));

  const toggleSection = (id: string) => {
    setOpenSection((prev) => (prev === id ? null : id));
  };

  // Etapa 139: setas percorrem o menu, Home/End vao as pontas e Esc fecha a
  // secao aberta devolvendo o foco ao gatilho dela.
  const fecharSecao = useCallback(
    (id: string) => setOpenSection((prev) => (prev === id ? null : prev)),
    [],
  );
  const menuTeclado = useMenuTeclado({ fecharSecao });

  return (
    <div
      className={cn(
        "relative flex flex-col h-screen bg-sidebar border-r border-sidebar-border/50 transition-all duration-500 ease-out-expo z-50 shadow-2xl shadow-black/40 group/sidebar",
        collapsed
          ? "w-[var(--sidebar-collapsed-width)]"
          : "w-[var(--sidebar-width)]",
      )}
    >
      {/* Dynamic Tactical Background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(234,56,76,0.03),transparent_50%)] pointer-events-none opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-1000" />
      <div className="absolute inset-y-0 right-0 w-[1px] bg-gradient-to-b from-transparent via-primary/20 to-transparent" />

      {/* Logo */}
      <div className="flex items-center gap-4 p-8 border-b border-sidebar-border/30 bg-gradient-to-b from-sidebar via-sidebar to-transparent shrink-0">
        <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-primary via-primary/80 to-primary/40 shadow-[0_8px_30px_rgba(var(--primary-rgb),0.5)] border border-white/20 animate-float">
          <Truck className="w-7 h-7 text-white" />
        </div>
        {!collapsed && (
          <div className="flex flex-col animate-in fade-in slide-in-from-left-4 duration-700 ease-out-expo">
            <span className="font-display font-black text-2xl tracking-tighter uppercase italic bg-gradient-to-r from-foreground via-foreground/80 to-primary bg-clip-text text-transparent drop-shadow-sm">
              Loggi Flow
            </span>
            <span className="text-xs text-primary font-black tracking-[0.4em] uppercase opacity-80">
              Nexus Edition
            </span>
          </div>
        )}
      </div>

      {/* Etapa 140: o recolher/expandir fica no DOM junto do logo, onde ele
          aparece na tela — antes era o ultimo elemento e o Tab passava por todo
          o menu antes de chegar ao botao que estava no topo. */}
      <Button
        variant="outline"
        size="icon"
        onClick={() => setRecolhidoPeloUsuario(!recolhidoPeloUsuario)}
        aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
        aria-expanded={!collapsed}
        aria-controls="sidebar-menu"
        className="absolute -right-3 top-20 w-6 h-6 rounded-full shadow-lg border-2 bg-background z-[60] hover:scale-110 active:scale-95 transition-transform hidden lg:flex"
      >
        {collapsed ? (
          <ChevronRight className="h-3 w-3" />
        ) : (
          <ChevronLeft className="h-3 w-3" />
        )}
      </Button>

      {/* XP Progress Bar */}
      {!collapsed && (
        <div className="px-4 py-3 border-b border-sidebar-border/50 bg-sidebar-accent/30 shrink-0">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5">
              {userLevel?.rank ? (
                <div
                  className="p-1 rounded flex items-center justify-center"
                  style={{ backgroundColor: `${userLevel.rank.color}20` }}
                  title={userLevel.rank.name}
                >
                  <Star
                    className="w-3 h-3 fill-current"
                    style={{ color: userLevel.rank.color }}
                  />
                </div>
              ) : (
                <div className="p-1 rounded bg-xp/20">
                  <Star className="w-3 h-3 text-xp fill-xp" />
                </div>
              )}
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                Nível {levelProgress.currentLevel}
              </span>
            </div>
            {userLevel?.rank && (
              <Badge
                variant="outline"
                className="text-xs px-1 h-3.5 border-none font-black uppercase tracking-tighter"
                style={{
                  backgroundColor: `${userLevel.rank.color}15`,
                  color: userLevel.rank.color,
                }}
              >
                {userLevel.rank.name}
              </Badge>
            )}
            <span className="text-xs font-bold text-xp">
              {Math.round(levelProgress.progress)}%
            </span>
          </div>
          <Progress value={levelProgress.progress} className="h-1 bg-xp/10" />
          <div className="flex justify-between items-center mt-1.5">
            <div className="flex items-center gap-1">
              <Coins className="w-3 h-3 text-warning" />
              <span className="text-xs font-bold text-foreground">
                {userLevel?.coins || 0}
              </span>
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">
              {levelProgress.currentLevelXP} / {levelProgress.nextLevelXP} XP
            </span>
          </div>
        </div>
      )}

      {/* Scroll indicator top */}
      <div className="absolute top-[145px] left-0 right-0 h-6 bg-gradient-to-b from-sidebar to-transparent z-10 pointer-events-none" />

      {/* Navigation */}
      // o nav usa roving tabindex: setas/Home/End movem o foco entre os links (etapa 139)
      <nav
        id="sidebar-menu"
        aria-label="Módulos do sistema"
        onKeyDown={menuTeclado}
        className="flex-1 px-3 py-4 space-y-1 overflow-y-auto scrollbar-none"
      >
        {menuSections.map((section) => (
          <Collapsible
            key={section.id}
            data-secao-id={section.id}
            open={openSection === section.id || collapsed}
            onOpenChange={() => !collapsed && toggleSection(section.id)}
          >
            <CollapsibleTrigger asChild>
              <button
                data-gatilho-secao={section.id}
                aria-expanded={openSection === section.id || collapsed}
                title={collapsed ? section.title : undefined}
                className={cn(
                  "flex items-center gap-3 w-full px-[var(--density-shell-padding-x,1rem)] py-[calc(var(--density-nav-item-padding,0.5rem)*1.5)] rounded-xl transition-all duration-300 group active-press",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  isSectionActive(section)
                    ? "bg-primary/10 text-primary shadow-sm shadow-primary/5 border border-primary/10"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground border border-transparent",
                )}
              >
                <section.icon
                  className={cn(
                    "w-5 h-5 flex-shrink-0 transition-all duration-300",
                    isSectionActive(section)
                      ? "text-primary scale-110 drop-shadow-[0_0_8px_rgba(var(--primary-rgb),0.3)]"
                      : "group-hover:scale-110",
                  )}
                />
                {!collapsed && (
                  <>
                    <span className="flex-1 text-left text-xs font-black uppercase tracking-[0.15em]">
                      {section.title}
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-xs font-bold text-muted-foreground/40 tabular-nums mr-1"
                    >
                      {itensVisiveis(section.items, isAdmin).length}
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        "w-4 h-4 transition-transform duration-500 ease-out-expo",
                        openSection === section.id && "rotate-180 text-primary",
                      )}
                    />
                  </>
                )}
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-1 mt-1">
              {itensVisiveis(section.items, isAdmin).map((item, idx) => (
                <div
                  key={item.url}
                  className="animate-in fade-in slide-in-from-left-2 duration-150"
                  style={{ animationDelay: `${idx * 30}ms` }}
                >
                  <NavLink
                    to={item.url}
                    aria-label={item.title}
                    aria-current={isActive(item.url) ? "page" : undefined}
                    title={collapsed ? item.title : undefined}
                    onMouseEnter={() => prefetch(item.url)}
                    onClick={() =>
                      registrarEventoNavegacao(
                        { tipo: "menu", rota: item.url, rotulo: item.title },
                        user?.id,
                      ).catch(() => undefined)
                    }
                    className={cn(
                      "flex items-center gap-3 px-[var(--density-shell-padding-x,1rem)] py-[calc(var(--density-nav-item-padding,0.5rem)*1.5)] rounded-xl transition-all duration-500 group/item relative overflow-hidden active-press",
                      // Etapa 127/141: contorno de foco visivel tambem sobre o
                      // fundo escuro da sidebar (teclado e leitor de tela).
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                      collapsed ? "justify-center" : "ml-4",
                      isActive(item.url)
                        ? "bg-gradient-to-br from-primary via-primary to-primary-glow text-white shadow-lg shadow-primary/25 scale-[1.02] border border-white/10"
                        : "text-sidebar-foreground/70 hover:bg-primary/5 hover:text-primary hover:translate-x-1",
                    )}
                  >
                    {/* Active indicator glow */}
                    {isActive(item.url) && !collapsed && (
                      <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-6 rounded-full bg-white/40 blur-[2px]" />
                    )}
                    <item.icon
                      className={cn(
                        "w-4 h-4 flex-shrink-0 transition-all duration-500",
                        isActive(item.url)
                          ? "scale-110 drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]"
                          : "group-hover/item:scale-110",
                      )}
                    />
                    {!collapsed && (
                      <span className="text-sm font-bold tracking-tight">
                        {item.title}
                      </span>
                    )}
                  </NavLink>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>
        ))}

        {/* Gamification Section */}
        <div className="pt-4 mt-4 border-t border-sidebar-border/50">
          {!collapsed && (
            <div className="flex items-center gap-2 px-3 mb-2">
              <Gamepad2 className="w-4 h-4 text-xp" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Gamificação
              </span>
            </div>
          )}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => reabrirOnboarding?.()}
              title="Retomar o tour de primeiros passos"
              className={cn(
                "w-full flex items-center gap-3 px-[calc(var(--density-shell-padding-x,1rem)*0.75)] py-[var(--density-nav-item-padding,0.5rem)] rounded-lg transition-all duration-200 group",
                "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                collapsed && "justify-center",
              )}
            >
              <Sparkles className="w-4 h-4 flex-shrink-0 transition-transform duration-200 group-hover:scale-110" />
              {!collapsed && (
                <span className="text-sm font-medium">
                  Retomar tour
                </span>
              )}
            </button>
            {gamificationItems.map((item) => (
              <NavLink
                key={item.url}
                to={item.url}
                aria-label={item.title}
                title={collapsed ? item.title : undefined}
                onClick={() =>
                  registrarEventoNavegacao(
                    { tipo: "menu", rota: item.url, rotulo: item.title },
                    user?.id,
                  ).catch(() => undefined)
                }
                className={cn(
                  "flex items-center gap-3 px-[calc(var(--density-shell-padding-x,1rem)*0.75)] py-[var(--density-nav-item-padding,0.5rem)] rounded-lg transition-all duration-200 group",
                  collapsed && "justify-center",
                  isActive(item.url)
                    ? "bg-gradient-to-r from-xp/20 to-primary/20 text-primary border border-primary/20"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                <item.icon
                  className={cn(
                    "w-4 h-4 flex-shrink-0 transition-transform duration-200",
                    !isActive(item.url) && "group-hover:scale-110",
                    isActive(item.url) && "text-xp",
                  )}
                />
                {!collapsed && (
                  <span className="text-sm font-medium">{item.title}</span>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>

      {/* Scroll indicator bottom */}
      <div className="absolute bottom-[180px] left-0 right-0 h-6 bg-gradient-to-t from-sidebar to-transparent z-10 pointer-events-none" />

      {/* Admin Section */}
      {isAdmin && (
        <div className="px-3 py-2 border-t border-sidebar-border/50 shrink-0">
          {!collapsed && (
            <div className="flex items-center gap-2 px-3 mb-2">
              <Shield className="w-3 h-3 text-warning" />
              <span className="text-xs font-bold text-warning uppercase tracking-wider">
                Admin
              </span>
            </div>
          )}
          {adminItems.map((item) => (
            <NavLink
              key={item.url}
              to={item.url}
              aria-label={item.title}
              title={collapsed ? item.title : undefined}
              onClick={() =>
                registrarEventoNavegacao(
                  { tipo: "menu", rota: item.url, rotulo: item.title },
                  user?.id,
                ).catch(() => undefined)
              }
              className={cn(
                "flex items-center gap-3 px-[calc(var(--density-shell-padding-x,1rem)*0.75)] py-[var(--density-nav-item-padding,0.5rem)] rounded-lg transition-all duration-200 group",
                collapsed && "justify-center",
                isActive(item.url)
                  ? "bg-warning/20 text-warning border border-warning/30"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && (
                <span className="text-sm font-medium">{item.title}</span>
              )}
            </NavLink>
          ))}
        </div>
      )}

      {/* AI Assistant Button */}
      <div className="p-3 border-t border-sidebar-border shrink-0">
        <Sheet open={assistenteAberto} onOpenChange={setAssistenteAberto}>
          <SheetTrigger asChild>
            <div
              {...ACIONAVEL}
              aria-label="Assistente IA"
              onKeyDown={onKeyDownAcionavel(() => setAssistenteAberto(true))}
              className={cn(
                "flex items-center gap-3 px-[calc(var(--density-shell-padding-x,1rem)*0.75)] py-[calc(var(--density-nav-item-padding,0.5rem)*1.25)] rounded-xl transition-all duration-200 group w-full",
                "bg-gradient-to-r from-primary/15 via-primary/10 to-transparent",
                "text-primary hover:from-primary/25 hover:via-primary/15",
                "border border-primary/20 hover:border-primary/40",
                "shadow-sm hover:shadow-md hover:shadow-primary/10",
              )}
            >
              <div className="relative">
                <Bot className="w-5 h-5 flex-shrink-0" />
                <Sparkles className="w-2.5 h-2.5 absolute -top-1 -right-1 text-xp animate-pulse" />
              </div>
              {!collapsed && (
                <span className="font-semibold text-sm">Assistente IA</span>
              )}
            </div>
          </SheetTrigger>
          <SheetContent side="right" className="w-[400px] sm:w-[540px] p-0">
            <SheetHeader className="p-4 border-b bg-gradient-to-r from-primary/5 to-transparent">
              <SheetTitle className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Bot className="h-5 w-5 text-primary" />
                </div>
                Assistente de Logística
              </SheetTitle>
            </SheetHeader>
            <div className="p-4 h-[calc(100vh-80px)]">
              <Suspense
                fallback={
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                    Carregando assistente...
                  </div>
                }
              >
                <AIAssistant />
              </Suspense>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Settings */}
      <div className="p-3 border-t border-sidebar-border">
        <NavLink
          to="/configuracoes"
          aria-label="Configurações"
          title={collapsed ? "Configurações" : undefined}
          onClick={() =>
            registrarEventoNavegacao(
              { tipo: "menu", rota: "/configuracoes", rotulo: "Configurações" },
              user?.id,
            ).catch(() => undefined)
          }
          className={cn(
            "flex items-center gap-3 px-[calc(var(--density-shell-padding-x,1rem)*0.75)] py-[var(--density-nav-item-padding,0.5rem)] rounded-lg transition-all duration-200 group",
            collapsed && "justify-center",
            isActive("/configuracoes")
              ? "bg-sidebar-accent text-sidebar-accent-foreground"
              : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
          )}
        >
          <Cog className="w-5 h-5 flex-shrink-0 group-hover:rotate-90 transition-transform duration-500" />
          {!collapsed && (
            <span className="text-sm font-medium">Configurações</span>
          )}
        </NavLink>
      </div>

    </div>
  );
});
