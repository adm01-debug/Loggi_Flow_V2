import { lazy, Suspense, memo, useEffect } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "@/hooks/auth/useAuth";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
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
import { RedirecionarAntigo } from "@/components/common/RedirecionarAntigo";
import { NavigationProvider } from "@/hooks/common/useNavigationHistory";
import { CanalConfuso } from "@/components/layout/CanalConfuso";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import { RouteTransition } from "@/components/common/PageTransition";

// Lazy load all pages
const Index = lazy(() => import("./pages/Index"));
const Auth = lazy(() => import("./pages/Auth"));
const FretesInternos = lazy(() => import("./pages/FretesInternos"));
const Fornecedores = lazy(() => import("./pages/Fornecedores"));
const Clientes = lazy(() => import("./pages/Clientes"));
const Ocorrencias = lazy(() => import("./pages/Ocorrencias"));
const Envios = lazy(() => import("./pages/Envios"));
const Coletas = lazy(() => import("./pages/Coletas"));
const Transportadoras = lazy(() => import("./pages/Transportadoras"));
const Despachos = lazy(() => import("./pages/Despachos"));
const Relatorios = lazy(() => import("./pages/Relatorios"));
const Conquistas = lazy(() => import("./pages/Conquistas"));
const Ranking = lazy(() => import("./pages/Ranking"));
const Configuracoes = lazy(() => import("./pages/Configuracoes"));
const AuditTrail = lazy(() => import("./pages/AuditTrail"));
const Lixeira = lazy(() => import("./pages/Lixeira"));
const Profile = lazy(() => import("./pages/Profile"));
const GestaoBox = lazy(() => import("./pages/GestaoBox"));
const SLADashboard = lazy(() => import("./pages/SLADashboard"));
const CalendarioLogistico = lazy(() => import("./pages/CalendarioLogistico"));
const CotacaoFrete = lazy(() => import("./pages/CotacaoFrete"));
const CustosDashboard = lazy(() => import("./pages/CustosDashboard"));
const AlertasCusto = lazy(() => import("./pages/AlertasCusto"));
const DossieRenegociacao = lazy(() => import("./pages/DossieRenegociacao"));
const MapaRotas = lazy(() => import("./pages/MapaRotas"));
const RastreamentoMotorista = lazy(
  () => import("./pages/RastreamentoMotorista"),
);
const Notificacoes = lazy(() => import("./pages/Notificacoes"));
// Etapa 124: fila de operacoes feitas sem conexao.
const Pendencias = lazy(() => import("./pages/Pendencias"));
const Analytics = lazy(() => import("./pages/Analytics"));
const RastreamentoPublico = lazy(() => import("./pages/RastreamentoPublico"));
const APIDocumentation = lazy(() => import("./pages/APIDocumentation"));
const LojaRecompensas = lazy(() => import("./pages/LojaRecompensas"));
const ConciliacaoFinanceira = lazy(
  () => import("./pages/ConciliacaoFinanceira"),
);
const RotasTransportadoras = lazy(() => import("./pages/RotasTransportadoras"));
const MapaSite = lazy(() => import("./pages/MapaSite"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const GerenciamentoUsuarios = lazy(
  () => import("./pages/GerenciamentoUsuarios"),
);
const AprovacaoResetSenha = lazy(() => import("./pages/AprovacaoResetSenha"));
const Seguranca = lazy(() => import("./pages/Seguranca"));
const RateLimitDashboard = lazy(() => import("./pages/RateLimitDashboard"));
const GestaoRodonaves = lazy(() => import("./pages/GestaoRodonaves"));
const GestaoMelhorEnvio = lazy(() => import("./pages/GestaoMelhorEnvio"));
const IntegracoesTransportadoras = lazy(() => import("./pages/IntegracoesTransportadoras"));
const DashboardExecutivo = lazy(() => import("./pages/DashboardExecutivo"));
const InteligenciaFrete = lazy(() => import("./pages/InteligenciaFrete"));
const CotacaoMultiCanal = lazy(() => import("./pages/CotacaoMultiCanal"));
const DashboardCotacoes = lazy(() => import("./pages/DashboardCotacoes"));
const PainelOTIF = lazy(() => import("./pages/PainelOTIF"));
const PainelSLA = lazy(() => import("./pages/PainelSLA"));
const KanbanEntregas = lazy(() => import("./pages/KanbanEntregas"));
const RelatorioPDF = lazy(() => import("./pages/RelatorioPDF"));
const ConciliacaoAutomatica = lazy(
  () => import("./pages/ConciliacaoAutomatica"),
);
const ImportacaoMassa = lazy(() => import("./pages/ImportacaoMassa"));
const AutomacaoRegras = lazy(() => import("./pages/AutomacaoRegras"));
const CentralRastreamento = lazy(() => import("./pages/CentralRastreamento"));
const AdminTelemetria = lazy(() => import("./pages/AdminTelemetria"));
const RastreamentoRealTime = lazy(() => import("./pages/RastreamentoRealTime"));
const GestaoWebhooks = lazy(() => import("./pages/GestaoWebhooks"));
const IntegracaoBitrix = lazy(() => import("./pages/IntegracaoBitrix"));
const LogisticaReversa = lazy(() => import("./pages/LogisticaReversa"));
const AdminADR = lazy(() => import("./pages/AdminADR"));
const ConfiguracoesFrete = lazy(() => import("./pages/ConfiguracoesFrete"));
const AdminDbHealth = lazy(() => import("./pages/admin/DbHealth"));
const AdminQualityGate = lazy(() => import("./pages/admin/QualityGate"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ExportacaoDados = lazy(() => import("./pages/ExportacaoDados"));

// Lazy load non-critical providers
const LazyProviders = lazy(() => import("./components/LazyProviders"));

const queryClient = new QueryClient({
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
      {/* prettier-ignore */}
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="/" element={<ProtectedRoute><Index /></ProtectedRoute>} />
        <Route path="/fretes-internos" element={<ProtectedRoute><FretesInternos /></ProtectedRoute>} />
        <Route path="/fornecedores" element={<ProtectedRoute><Fornecedores /></ProtectedRoute>} />
        <Route path="/clientes" element={<ProtectedRoute><Clientes /></ProtectedRoute>} />
        <Route path="/ocorrencias" element={<ProtectedRoute><Ocorrencias /></ProtectedRoute>} />
        <Route path="/ocorrencias/:id" element={<ProtectedRoute><Ocorrencias /></ProtectedRoute>} />
        <Route path="/envios" element={<ProtectedRoute><Envios /></ProtectedRoute>} />
        <Route path="/envios/:id" element={<ProtectedRoute><Envios /></ProtectedRoute>} />
        <Route path="/coletas" element={<ProtectedRoute><Coletas /></ProtectedRoute>} />
        <Route path="/coletas/:id" element={<ProtectedRoute><Coletas /></ProtectedRoute>} />
        <Route path="/transportadoras" element={<ProtectedRoute><Transportadoras /></ProtectedRoute>} />
        <Route path="/despachos" element={<ProtectedRoute><Despachos /></ProtectedRoute>} />
        <Route path="/relatorios" element={<ProtectedRoute><Relatorios /></ProtectedRoute>} />
        <Route path="/conquistas" element={<ProtectedRoute><Conquistas /></ProtectedRoute>} />
        <Route path="/ranking" element={<ProtectedRoute><Ranking /></ProtectedRoute>} />
        <Route path="/configuracoes" element={<ProtectedRoute><Configuracoes /></ProtectedRoute>} />
        <Route path="/perfil" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/gestao-box" element={<ProtectedRoute><GestaoBox /></ProtectedRoute>} />
        <Route path="/sla-dashboard" element={<ProtectedRoute><SLADashboard /></ProtectedRoute>} />
        <Route path="/calendario" element={<ProtectedRoute><CalendarioLogistico /></ProtectedRoute>} />
        <Route path="/cotacao-frete" element={<ProtectedRoute><CotacaoFrete /></ProtectedRoute>} />
        <Route path="/custos" element={<ProtectedRoute><CustosDashboard /></ProtectedRoute>} />
        <Route path="/alertas-custo" element={<ProtectedRoute><AlertasCusto /></ProtectedRoute>} />
        <Route path="/dossie-renegociacao" element={<ProtectedRoute><DossieRenegociacao /></ProtectedRoute>} />
        <Route path="/mapa-rotas" element={<ProtectedRoute><MapaRotas /></ProtectedRoute>} />
        <Route path="/rastreamento-motorista" element={<ProtectedRoute><RastreamentoMotorista /></ProtectedRoute>} />
        <Route path="/notificacoes" element={<ProtectedRoute><Notificacoes /></ProtectedRoute>} />
        <Route path="/pendencias" element={<ProtectedRoute><Pendencias /></ProtectedRoute>} />
        <Route path="/analises" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
        <Route path="/loja" element={<ProtectedRoute><LojaRecompensas /></ProtectedRoute>} />
        <Route path="/conciliacao" element={<ProtectedRoute><ConciliacaoFinanceira /></ProtectedRoute>} />
        <Route path="/rotas-transportadoras" element={<ProtectedRoute><RotasTransportadoras /></ProtectedRoute>} />
        <Route path="/logistica-reversa" element={<ProtectedRoute><LogisticaReversa /></ProtectedRoute>} />
        <Route path="/gestao-rodonaves" element={<ProtectedRoute><GestaoRodonaves /></ProtectedRoute>} />
        <Route path="/melhor-envio" element={<ProtectedRoute><GestaoMelhorEnvio /></ProtectedRoute>} />
        <Route path="/integracoes-transportadoras" element={<ProtectedRoute requiredRole="admin"><IntegracoesTransportadoras /></ProtectedRoute>} />
        <Route path="/dashboard-executivo" element={<ProtectedRoute><DashboardExecutivo /></ProtectedRoute>} />
        <Route path="/inteligencia-frete" element={<ProtectedRoute><InteligenciaFrete /></ProtectedRoute>} />
        <Route path="/cotacao-multicanal" element={<ProtectedRoute><CotacaoMultiCanal /></ProtectedRoute>} />
        <Route path="/dashboard-cotacoes" element={<ProtectedRoute><DashboardCotacoes /></ProtectedRoute>} />
        <Route path="/painel-otif" element={<ProtectedRoute><PainelOTIF /></ProtectedRoute>} />
        <Route path="/painel-sla" element={<ProtectedRoute><PainelSLA /></ProtectedRoute>} />
        <Route path="/kanban-entregas" element={<ProtectedRoute><KanbanEntregas /></ProtectedRoute>} />
        <Route path="/relatorio-pdf" element={<ProtectedRoute><RelatorioPDF /></ProtectedRoute>} />
        <Route path="/conciliacao-automatica" element={<ProtectedRoute><ConciliacaoAutomatica /></ProtectedRoute>} />
        <Route path="/importacao-massa" element={<ProtectedRoute><ImportacaoMassa /></ProtectedRoute>} />
        <Route path="/automacao-regras" element={<ProtectedRoute><AutomacaoRegras /></ProtectedRoute>} />
        <Route path="/central-rastreamento" element={<ProtectedRoute><CentralRastreamento /></ProtectedRoute>} />
        <Route path="/rastreamento" element={<ProtectedRoute><CentralRastreamento /></ProtectedRoute>} />
        <Route path="/entregas" element={<ProtectedRoute><CentralRastreamento /></ProtectedRoute>} />
        <Route path="/entregas/:id" element={<ProtectedRoute><RastreamentoRealTime /></ProtectedRoute>} />
        <Route path="/rastreamento/:id" element={<ProtectedRoute><RastreamentoRealTime /></ProtectedRoute>} />
        <Route path="/auditoria" element={<ProtectedRoute requiredRole="admin"><AuditTrail /></ProtectedRoute>} />
        <Route path="/lixeira" element={<ProtectedRoute requiredRole="admin"><Lixeira /></ProtectedRoute>} />
        <Route path="/mapa" element={<ProtectedRoute><MapaSite /></ProtectedRoute>} />
        <Route path="/documentacao-api" element={<ProtectedRoute requiredRole="admin"><APIDocumentation /></ProtectedRoute>} />
        <Route path="/gerenciamento-usuarios" element={<ProtectedRoute requiredRole="admin"><GerenciamentoUsuarios /></ProtectedRoute>} />
        <Route path="/aprovacao-reset-senha" element={<ProtectedRoute requiredRole="admin"><AprovacaoResetSenha /></ProtectedRoute>} />
        <Route path="/seguranca" element={<ProtectedRoute requiredRole="admin"><Seguranca /></ProtectedRoute>} />
        <Route path="/limite-requisicoes" element={<ProtectedRoute requiredRole="admin"><RateLimitDashboard /></ProtectedRoute>} />
        <Route path="/admin/telemetria" element={<ProtectedRoute requiredRole="admin"><AdminTelemetria /></ProtectedRoute>} />
        <Route path="/webhooks" element={<ProtectedRoute requiredRole="admin"><GestaoWebhooks /></ProtectedRoute>} />
        <Route path="/bitrix24" element={<ProtectedRoute requiredRole="admin"><IntegracaoBitrix /></ProtectedRoute>} />
        <Route path="/admin/adr" element={<ProtectedRoute requiredRole="admin"><AdminADR /></ProtectedRoute>} />
        <Route path="/admin/saude-banco" element={<ProtectedRoute requiredRole="admin"><AdminDbHealth /></ProtectedRoute>} />
        <Route path="/admin/portao-qualidade" element={<ProtectedRoute requiredRole="admin"><AdminQualityGate /></ProtectedRoute>} />
        <Route path="/config-frete" element={<ProtectedRoute><ConfiguracoesFrete /></ProtectedRoute>} />
        <Route path="/exportacao" element={<ProtectedRoute><ExportacaoDados /></ProtectedRoute>} />
        <Route path="/rastrear" element={<RastreamentoPublico />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        {/* Etapa 183: enderecos descontinuados caem na rota atual (mapa em
            src/lib/redirecionamentos.ts), com replace para nao sujar o historico. */}
        <Route path="/dashboard" element={<Navigate to="/" replace />} />
        <Route path="/visao-geral" element={<Navigate to="/" replace />} />
        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="/tracking" element={<Navigate to="/central-rastreamento" replace />} />
        <Route path="/rastreio" element={<Navigate to="/central-rastreamento" replace />} />
        <Route path="/cotacoes" element={<Navigate to="/dashboard-cotacoes" replace />} />
        <Route path="/usuarios" element={<Navigate to="/gerenciamento-usuarios" replace />} />
        <Route path="/relatorios-pdf" element={<Navigate to="/relatorio-pdf" replace />} />
        <Route path="/envio/:id" element={<RedirecionarAntigo para="/envios/:id" />} />
        <Route path="/coleta/:id" element={<RedirecionarAntigo para="/coletas/:id" />} />
        <Route path="/ocorrencia/:id" element={<RedirecionarAntigo para="/ocorrencias/:id" />} />
        <Route path="/entrega/:id" element={<RedirecionarAntigo para="/entregas/:id" />} />
        <Route path="/analytics" element={<Navigate to="/analises" replace />} />
        <Route path="/audit-trail" element={<Navigate to="/auditoria" replace />} />
        <Route path="/admin/db-health" element={<Navigate to="/admin/saude-banco" replace />} />
        <Route path="/admin/quality-gate" element={<Navigate to="/admin/portao-qualidade" replace />} />
        <Route path="/api-docs" element={<Navigate to="/documentacao-api" replace />} />
        <Route path="/rate-limit" element={<Navigate to="/limite-requisicoes" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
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
