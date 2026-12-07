import {
  useCallback,
  useEffect,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useLocalStorage } from "@/hooks/common/useLocalStorage";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { NavigationContext } from "./navigationContext";
import { recentPagesStorageKey } from "./recentPagesStorage";
import { getDeclaredParent } from "./routeParents";
import type { VisitedPage, NavigationContextValue } from "./navigationContext";
import {
  registrarEventoNavegacao,
  type OrigemVoltar,
} from "@/lib/telemetriaNavegacao";
// Route labels for display
// eslint-disable-next-line react-refresh/only-export-components
export const routeLabels: Record<string, string> = {
  "/": "Dashboard",
  "/analytics": "Analytics",
  "/sla-dashboard": "Dashboard SLA",
  "/calendario": "Calendário",
  "/custos": "Custos Logísticos",
  "/conciliacao": "Conciliação",
  "/alertas-custo": "Alertas de Custo",
  "/coletas": "Coletas",
  "/despachos": "Cotação e Despacho",
  "/envios": "Envios",
  "/fretes-internos": "Fretes Internos",
  "/gestao-box": "Gestão de BOX",
  "/ocorrencias": "Ocorrências",
  "/transportadoras": "Transportadoras",
  "/rotas-transportadoras": "Rotas",
  "/cotacao-frete": "Cotação Frete",
  "/mapa-rotas": "Mapa de Rotas",
  "/rastreamento-motorista": "Rastreamento",
  "/fornecedores": "Fornecedores",
  "/clientes": "Clientes",
  "/relatorios": "Relatórios",
  "/ranking": "Ranking",
  "/conquistas": "Conquistas",
  "/loja": "Loja de Recompensas",
  "/notificacoes": "Notificações",
  "/gerenciamento-usuarios": "Usuários",
  "/seguranca": "Segurança",
  "/configuracoes": "Configurações",
  "/perfil": "Perfil",
  "/melhor-envio": "Melhor Envio",
  "/gestao-rodonaves": "Rodonaves",
  "/dashboard-executivo": "Dashboard Executivo",
  "/inteligencia-frete": "Inteligência de Frete",
  "/central-rastreamento": "Central de Rastreamento",
  "/entregas": "Entregas",
  "/rastreamento": "Entregas",
  "/painel-otif": "Painel OTIF",
  "/kanban-entregas": "Kanban Entregas",
  "/importacao-massa": "Importação em Massa",
  "/automacao-regras": "Automação de Regras",
  "/auditoria": "Auditoria",
  "/lixeira": "Lixeira",
};


const MAX_RECENT = 12;


export type NavigationDirection = 'forward' | 'back' | 'none';



/**
 * Fonte única da navegacao (etapa 013 do PLANO_UX_NAVEGACAO_200_ETAPAS).
 * Antes cada uma das 7 superficies chamava `useNavigationHistory()` e ficava
 * com a sua propria pilha, o seu proprio `directionRef` e o seu proprio
 * `insert` em security_events — uma navegacao gerava ate 7 `page_view`
 * (etapa 014). Aqui a pilha, o historico recente e o `goBack` vivem em um
 * lugar so, montado em App.tsx.
 */
export function NavigationProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const storageKey = recentPagesStorageKey(user?.id);
  const [recentPages, setRecentPages] = useLocalStorage<VisitedPage[]>(
    storageKey,
    [],
  );

  // Etapa 050: ao trocar de usuario (ou sair), a lista em memoria passa a ser a
  // do novo usuario. A do usuario anterior continua na chave dele, sem vazar.
  const lastStorageKeyRef = useRef(storageKey);
  useEffect(() => {
    if (lastStorageKeyRef.current === storageKey) return;
    lastStorageKeyRef.current = storageKey;
    let stored: VisitedPage[] = [];
    try {
      const raw = window.localStorage.getItem(storageKey);
      stored = raw ? (JSON.parse(raw) as VisitedPage[]) : [];
    } catch {
      stored = [];
    }
    setRecentPages(stored);
  }, [storageKey, setRecentPages]);
  const [historyStack, setHistoryStack] = useState<string[]>([]);
  // Etapa 134: pilha de avanco. O `navigate(1)` cru nunca sabia se havia para
  // onde ir (deep link, troca por link depois de voltar). Aqui o caminho que o
  // Voltar deixou e guardado e consumido pelo Alt+->.
  const [forwardStack, setForwardStack] = useState<string[]>([]);
  const forwardStackRef = useRef<string[]>([]);
  const avancandoRef = useRef(false);
  const prevPathRef = useRef(location.pathname);
  const historyStackRef = useRef<string[]>(historyStack);
  // A direcao e publicada em estado: ler ref durante o render e proibido pelo
  // React Compiler. A ref continua decidindo o back antes do setState.
  const [direction, setDirection] = useState<NavigationDirection>("none");

  useEffect(() => {
    historyStackRef.current = historyStack;
  }, [historyStack]);

  useEffect(() => {
    forwardStackRef.current = forwardStack;
  }, [forwardStack]);

  useEffect(() => {
    const currentPath = location.pathname;

    // Skip auth pages
    if (currentPath === "/auth" || currentPath === "/reset-password") return;

    const label =
      routeLabels[currentPath] || currentPath.split("/").pop() || "Página";

    // Detect navigation direction by comparing with the stack. A comparacao
    // usa `prevPathRef` antes de qualquer setState: dentro do updater do
    // setHistoryStack o React pode chamar a funcao duas vezes (StrictMode),
    // e ler a ref la dentro dava "none" na primeira navegacao.
    const stack = historyStackRef.current;
    const isGoingBack =
      stack.length > 1 && stack[stack.length - 2] === currentPath;
    let nextDirection: NavigationDirection = "none";
    if (isGoingBack) nextDirection = "back";
    else if (prevPathRef.current !== currentPath) nextDirection = "forward";

    setHistoryStack((prev) => {
      if (isGoingBack) return prev.slice(0, -1);
      // Avoid adding the same path multiple times in a row
      if (prev[prev.length - 1] === currentPath) return prev;
      return [...prev, currentPath];
    });

    // O caminho que esta sendo deixado entra na pilha de avanco; qualquer
    // navegacao nova (link, menu, atalho) descarta o ramo que ficou para tras.
    if (isGoingBack) {
      const saindo = prevPathRef.current;
      setForwardStack((prev) => [...prev, saindo]);
    } else if (avancandoRef.current) {
      avancandoRef.current = false;
      setForwardStack((prev) => prev.slice(0, -1));
    } else if (prevPathRef.current !== currentPath) {
      setForwardStack([]);
    }
    setDirection(nextDirection);

    setRecentPages((prev) => {
      const filtered = prev.filter((p) => p.path !== currentPath);
      const newEntry: VisitedPage = {
        path: currentPath,
        label,
        timestamp: Date.now(),
      };
      return [newEntry, ...filtered].slice(0, MAX_RECENT);
    });

    // Track page view in security_events for audit/UX analytics.
    // Uma linha por navegacao: o provider e montado uma vez.
    const trackPageView = async () => {
      if (user?.id) {
        await supabase.from("security_events").insert({
          user_id: user.id,
          event_type: "page_view",
          description: `Visualizou: ${label}`,
          severity: "low",
          ip_address: "client-side",
          metadata: {
            path: currentPath,
            label,
            timestamp: new Date().toISOString(),
          },
        });
      }
    };
    trackPageView();

    // Etapa 194: a troca de tela vira evento de produto em telemetry_logs.
    // Nao bloqueia a pintura: a tela aparece antes da gravacao terminar.
    if (user?.id) {
      registrarEventoNavegacao(
        { tipo: "tela", rota: currentPath, rotulo: label },
        user.id,
      ).catch(() => undefined);
    }

    prevPathRef.current = currentPath;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, user?.id]);

  const getPageLabel = useCallback((path: string) => {
    return routeLabels[path] || path.split("/").pop() || "Página";
  }, []);

  // Etapas 022 e 026: a pilha interna do app decide o destino do Voltar.
  // Sem entrada anterior, cai no pai da rota atual (registro de rotas) ou "/".
  // `window.history.length > 2` nunca mais e criterio: ele conta a sessao
  // inteira do navegador, nao a navegacao dentro do app.
  const goBack = useCallback(
    (origem: OrigemVoltar = "cabecalho") => {
      const previous = historyStack[historyStack.length - 2];
      const destino = previous ?? getFallbackPath(location.pathname);
      if (user?.id) {
        registrarEventoNavegacao(
          { tipo: "voltar", rota: location.pathname, destino, origem },
          user.id,
        ).catch(() => undefined);
      }
      if (previous) {
        navigate(-1);
        return;
      }
      navigate(getFallbackPath(location.pathname));
    },
    [historyStack, location.pathname, navigate, user],
  );

  // Etapa 134: Alt+-> vai para o caminho que o Voltar deixou e nunca dispara
  // sem destino.
  const goForward = useCallback(() => {
    const alvo = forwardStackRef.current[forwardStackRef.current.length - 1];
    if (!alvo) return;
    avancandoRef.current = true;
    navigate(alvo);
  }, [navigate]);

  // Etapa 025: o Voltar anuncia o destino. Sem pilha (link direto, recarga) o
  // destino e o pai declarado da rota, nao "In?cio".
  const backTargetLabel = useMemo(() => {
    const previous = historyStack[historyStack.length - 2];
    const target = previous ?? getFallbackPath(location.pathname);
    const page = recentPages.find((p) => p.path === target);
    return page?.label ?? getPageLabel(target);
  }, [historyStack, location.pathname, recentPages, getPageLabel]);

  const value = useMemo<NavigationContextValue>(
    () => ({
      recentPages,
      backTargetLabel,
      currentLabel: getPageLabel(location.pathname),
      direction,
      getPageLabel,
      goBack,
      canGoBack: historyStack.length > 1 || location.pathname !== "/",
      goForward,
      canGoForward: forwardStack.length > 0,
    }),
    [
      recentPages,
      backTargetLabel,
      getPageLabel,
      location.pathname,
      direction,
      goBack,
      goForward,
      historyStack.length,
      forwardStack.length,
    ],
  );

  return (
    <NavigationContext.Provider value={value}>
      {children}
    </NavigationContext.Provider>
  );
}

/**
 * Pai da rota atual, usado pelo Voltar quando nao ha entrada na pilha.
 * Ex.: /rastreamento/abc/xyz -> /rastreamento/abc -> /rastreamento -> /
 */

// eslint-disable-next-line react-refresh/only-export-components
export function getFallbackPath(pathname: string): string {
  // Etapa 032: pai declarado vence a heuristica de segmento.
  const declared = getDeclaredParent(pathname);
  if (declared) return declared;
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length <= 1) return "/";
  return `/${segments.slice(0, -1).join("/")}`;
}

/**
 * Consome a navegacao do provider. Fora do provider (ex.: testes isolados de
 * componente) monta uma instancia local, para nenhum consumidor quebrar.
 */

// eslint-disable-next-line react-refresh/only-export-components
export function useNavigationHistory(): NavigationContextValue {
  const ctx = useContext(NavigationContext);
  // Etapa 016: fica no hook publico para valer com ou sem provider — o
  // NavigationProvider (PR #696) nao conhece o titulo da aba.
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname === "/auth" || pathname === "/reset-password") return;
    const label =
      routeLabels[pathname] || pathname.split("/").pop() || "Página";
    document.title = `${label} · Loggi Flow`;
  }, [pathname]);
  if (ctx) return ctx;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useStandaloneNavigation();
}

function useStandaloneNavigation(): NavigationContextValue {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [recentPages] = useState<VisitedPage[]>([]);
  const [stack, setStack] = useState<string[]>([]);
  const prevRef = useRef(location.pathname);
  const stackRef = useRef<string[]>(stack);

  useEffect(() => {
    stackRef.current = stack;
  }, [stack]);
  const [direction, setDirection] = useState<NavigationDirection>("none");

  useEffect(() => {
    const currentPath = location.pathname;
    const isGoingBack =
      stackRef.current.length > 1 &&
      stackRef.current[stackRef.current.length - 2] === currentPath;
    setStack((prev) => {
      if (isGoingBack) return prev.slice(0, -1);
      if (prev[prev.length - 1] === currentPath) return prev;
      return [...prev, currentPath];
    });
    let nextDirection: NavigationDirection = "none";
    if (isGoingBack) nextDirection = "back";
    else if (prevRef.current !== currentPath) nextDirection = "forward";
    setDirection(nextDirection);
    prevRef.current = currentPath;
  }, [location.pathname]);

  const getPageLabel = useCallback(
    (path: string) =>
      routeLabels[path] || path.split("/").pop() || "Página",
    [],
  );

  // Etapa 194: sem provider o destino e o pai declarado; a origem vem do
  // controle que chamou, para a telemetria diferenciar cabecalho, gesto etc.
  const goBack = useCallback(
    (origem: OrigemVoltar = "cabecalho") => {
      const previous = stack[stack.length - 2];
      const destino = previous ?? getFallbackPath(location.pathname);
      if (user?.id) {
        registrarEventoNavegacao(
          { tipo: "voltar", rota: location.pathname, destino, origem },
          user.id,
        ).catch(() => undefined);
      }
      if (previous) navigate(-1);
      else navigate(getFallbackPath(location.pathname));
    },
    [stack, location.pathname, navigate, user],
  );

  const backTargetLabel = getPageLabel(
    stack[stack.length - 2] ?? getFallbackPath(location.pathname),
  );

  return {
    recentPages,
    backTargetLabel,
    currentLabel: getPageLabel(location.pathname),
    direction,
    getPageLabel,
    goBack,
    canGoBack: stack.length > 1 || location.pathname !== "/",
    // Sem o provider nao existe pilha de avanco montada: o atalho fica inativo
    // em vez de chamar `navigate(1)` no escuro.
    goForward: () => {},
    canGoForward: false,
  };
}
