import { lazy, Suspense, memo, useEffect } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { mensagemDeFalha } from "@/lib/mensagensErro";
import { BrowserRouter, useLocation } from "react-router-dom";
import { AuthProvider } from "@/hooks/auth/useAuth";
import { MfaGateProvider } from "@/hooks/auth/useMfaGate";
// Etapa 120 do plano de UX: existiam duas barras de carregamento globais (esta e a
// GlobalLoadingBar do MainLayout, montada depois com z-index maior e sempre por
// cima). Ficou so esta, que parte das transicoes do router.
import { NavigationProgressBar } from "@/components/common/NavigationProgressBar";
import { useRouteAnnouncer } from "@/components/accessibility/LiveRegion";
import { nomeDaTela } from "@/lib/nomeDaTela";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { useGlobalShortcuts } from "@/hooks/common/useKeyboardShortcuts";
import { useRevalidarAoVoltarParaAba } from "@/hooks/data/useRevalidarAoVoltarParaAba";
import { NavigationProvider } from "@/hooks/common/useNavigationHistory";
import { CanalConfuso } from "@/components/layout/CanalConfuso";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import { RouteTransition } from "@/components/common/PageTransition";
import { RotasDoRegistro } from "@/components/common/RotasDoRegistro";

// Lazy load non-critical providers
const LazyProviders = lazy(() => import("./components/LazyProviders"));

/**
 * Etapa 125: falha que nenhum `onError` local pegou nao pode sumir.
 *
 * Antes, uma consulta ou mutacao sem `onError` proprio falhava calada: o
 * usuario via a lista vazia (ou o botao "nao fazendo nada") e nao sabia se
 * era erro ou se nao havia dado. Aqui a falha vira uma mensagem unica, com
 * a causa em portugues e o que fazer — `mensagemDeFalha` ja cobre rede,
 * permissao, prazo e servidor fora.
 *
 * Deduplicacao por 5 s: uma tela com tres consultas que quebram juntas nao
 * dispara tres avisos iguais.
 */
const ultimoAviso = new Map<string, number>();
const JANELA_AVISO_MS = 5_000;

function avisarFalhaGlobal(acao: string, erro: unknown) {
  const { titulo, explicacao, oQueFazer } = mensagemDeFalha(acao, erro);
  const chave = `${titulo}|${explicacao}`;
  const agora = Date.now();
  const anterior = ultimoAviso.get(chave);
  if (anterior !== undefined && agora - anterior < JANELA_AVISO_MS) return;
  ultimoAviso.set(chave, agora);
  toast.error(titulo, { description: `${explicacao} ${oQueFazer}`, duration: 8000 });
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (erro) => avisarFalhaGlobal("carregar os dados", erro),
  }),
  mutationCache: new MutationCache({
    onError: (erro) => avisarFalhaGlobal("concluir a alteração", erro),
  }),
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 5 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Lightweight loader — no framer-motion dependency
const PageLoader = memo(() => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="flex flex-col items-center gap-4 animate-in fade-in duration-300">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-primary/20 blur-xl animate-pulse" />
        <svg
          className="w-12 h-12 animate-spin text-primary relative z-10"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          />
        </svg>
      </div>
      <p className="text-muted-foreground text-sm font-medium">Carregando...</p>
    </div>
  </div>
));
PageLoader.displayName = "PageLoader";

// Etapa 121 do plano de UX: o leitor de tela passa a ouvir o nome da tela para
// onde se navegou ("Navegou para Clientes"), porque a troca de rota nao recarrega
// a pagina e nada avisava o usuario cego de que o conteudo mudou.
function useAnunciarRota() {
  const location = useLocation();
  const { announceRouteChange } = useRouteAnnouncer();

  useEffect(() => {
    const rota = location.pathname;
    // Etapa 121: nome vem do menu (fonte unica), com heranca para registros
    // filhos (/envios/123 -> Envios); titulo do documento como reserva.
    const titulo = nomeDaTela(rota) ?? document.title.split("|")[0].trim();
    announceRouteChange(titulo || rota);
  }, [location.pathname, announceRouteChange]);
}

function AppRoutes() {
  useGlobalShortcuts();
  useAnunciarRota();
  // Etapa 180: voltar para a aba revalida so o que esta na tela e venceu.
  useRevalidarAoVoltarParaAba();

  return (
    // Etapa 012 do plano de UX: o `key={location.pathname}` que ficava aqui
    // remontava a arvore inteira a cada navegacao e zerava o estado do shell
    // (sidebar colapsada, secao aberta, foco). A animacao de troca de tela
    // fica no PageTransition, que ja tem `key` propria no motion.div.
    <div className="w-full h-full">
      {/* A tabela de rotas fica no formato compacto de proposito: o prettier
          quebra cada <Route> em 7 linhas e o arquivo passa de 210 para 634
          linhas, estourando o max-lines de 400 sem mudar uma virgula de
          comportamento. Uma rota por linha tambem e o que o inventario de
          rotas (scripts/inventario/gerar-rotas.mjs) le. */}
      <RouteTransition>
        {/* Etapa 002 do plano de UX: nenhuma rota e escrita a mao aqui. Caminho,
          componente e nivel de protecao moram em `rotasComElemento`, inclusive
          a rota de fallback. */}
        <RotasDoRegistro />
      </RouteTransition>
    </div>
  );
}

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {/* O portao de 2FA fica ACIMA do roteador: dentro dele o portao seria
            reavaliado por rota - spinner de tela cheia em cada clique. */}
        <MfaGateProvider>
          {/* Etapa 071 do plano de UX: o ConfirmProvider existia completo
              (confirm/confirmDelete/confirmCritical, com digitacao e contagem
              regressiva) mas nunca era montado, e useConfirm lanca excecao sem
              ele. Montado aqui para todo o app ter o mesmo caminho de
              confirmacao. */}
          <ConfirmProvider>
            <TooltipProvider>
              {/* Etapa 107: um so Toaster. O antigo ficava sobreposto ao Sonner. */}
              <Sonner />
              <BrowserRouter>
                {/* Fonte unica da navegacao (etapas 013/014/022 do plano de UX):
                  montado UMA vez; Header, bottom nav, breadcrumbs e transicoes
                  leem o mesmo contexto. Fora do `key` de rota, para a pilha
                  sobreviver a navegacao. */}
                <NavigationProvider>
                  <CanalConfuso />
                  <NavigationProgressBar />
                  <Suspense fallback={<PageLoader />}>
                    <LazyProviders>
                      <ErrorBoundary>
                        <AppRoutes />
                      </ErrorBoundary>
                    </LazyProviders>
                  </Suspense>
                </NavigationProvider>
              </BrowserRouter>
            </TooltipProvider>
          </ConfirmProvider>
        </MfaGateProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
