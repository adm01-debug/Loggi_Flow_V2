/* eslint-disable max-lines */
import { useState, useEffect, memo, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import {
  Truck,
  Clock,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Settings2,
  RotateCcw,
  Activity,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { KPICard } from "@/components/dashboard/KPICard";
import { AlertsPanel } from "@/components/dashboard/AlertsPanel";
import { destinoDoAlerta } from "@/components/dashboard/alertsDestino";
const PerformanceChart = lazy(() =>
  import("@/components/dashboard/PerformanceChart").then((m) => ({
    default: m.PerformanceChart,
  })),
);
import { TransportadoraRanking } from "@/components/dashboard/TransportadoraRanking";
import { XPProgressBar } from "@/components/dashboard/XPProgressBar";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { QuickQuoteWidget } from "@/components/freight/QuickQuoteWidget";
import { DelayPredictionPanel } from "@/components/predictions/DelayPredictionPanel";
import {
  IntelligentLogisticsWidget,
  LogisticsMapWidget,
} from "@/components/dashboard";
import {
  DraggableDashboard,
  DashboardWidget,
} from "@/components/dashboard/DraggableDashboard";
import { WidgetPicker } from "@/components/dashboard/WidgetPicker";
import { WidgetErrorBoundary } from "@/components/common/WidgetErrorBoundary";
import { FavoriteMetricsBar } from "@/components/dashboard/FavoriteMetricsBar";
import { LiveStatusBar } from "@/components/dashboard/LiveStatusBar";
import { SystemHealthWidget } from "@/components/dashboard/SystemHealthWidget";
import {
  ORDEM_PADRAO_WIDGETS,
  widgetsDisponiveis,
} from "@/components/dashboard/widgetOrder";
import { Button } from "@/components/ui/button";
import { SkeletonChart, SkeletonKPICard } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/common/ErrorState";
import { DateRangePicker } from "@/components/common/DateRangePicker";
import { subDays } from "date-fns";
import { DateRange } from "react-day-picker";
import {
  useDashboardMetrics,
  type RecentAlert,
  useTransportadoraPerformance,
} from "@/hooks/analytics/useDashboardMetrics";
import { useAlertasDoPainel } from "@/hooks/analytics/useAlertasDoPainel";
import { useDashboardData } from "@/hooks/analytics/useDashboardData";
import { usePeriodoNaUrl } from "@/hooks/common/usePeriodoNaUrl";
import { useDashboardWidgets } from "@/hooks/analytics/useDashboardWidgets";
import { useRealtime } from "@/hooks/data/useRealtime";
import { useGamification } from "@/hooks/gamification/useGamification";
import { useLocalStorage } from "@/hooks/common/useLocalStorage";

// Isolated timer component to prevent full-page re-renders
const RefreshTimer = memo(({ lastRefresh }: { lastRefresh: Date }) => {
  const [secondsAgo, setSecondsAgo] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsAgo(Math.floor((Date.now() - lastRefresh.getTime()) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [lastRefresh]);

  const formatTimeSince = (secs: number) => {
    if (secs < 60) return `${secs}s atrás`;
    return `${Math.floor(secs / 60)}m atrás`;
  };

  return (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-success/10 text-success text-xs font-medium">
      <Activity className="w-3 h-3 animate-pulse" />
      <span className="hidden sm:inline">{formatTimeSince(secondsAgo)}</span>
    </div>
  );
});
RefreshTimer.displayName = "RefreshTimer";

// Constantes de modulo: array literal como queryKey tem identidade nova a cada
// render e reassina o canal de realtime (contrato em src/hooks/data/useRealtime.tsx).
const DASHBOARD_ENTREGAS_QUERY_KEY = ["dashboard-metrics", "recent-alerts"];
const DASHBOARD_COLETAS_QUERY_KEY = ["dashboard-metrics"];

export default function Index() {
  const [performanceMode, setPerformanceMode] = useState(false);
  // O `usePerformanceMonitor` roda no `MainLayout`, que envolve toda tela
  // privada. Chamar aqui tambem montava dois observers e cada metrica virava
  // dois registros no painel.
  const { refetch: refetchMetrics, isError: isErrorMetrics } =
    useDashboardMetrics();
  const {
    alertas: alerts,
    ocultos: alertsOcultos,
    dispensar: dispensarAlerta,
    restaurar: restaurarAlertas,
    isLoading: alertsLoading,
    isError: isErrorAlerts,
    refetch: refetchAlerts,
  } = useAlertasDoPainel();
  const navigate = useNavigate();
  const abrirAlerta = (alerta: RecentAlert) => {
    const destino = destinoDoAlerta(alerta);
    if (destino) navigate(destino);
  };
  const {
    data: transportadoras = [],
    isLoading: transportadorasLoading,
    isError: isErrorTransportadoras,
  } = useTransportadoraPerformance();
  const { userLevel } = useGamification();
  const { isEditMode, toggleEditMode, availableWidgets } =
    useDashboardWidgets();

  // Cumprimento calculado no inicializador (o relogio do cliente so existe
  // depois da montagem, por isso nao da para usar no estado inicial do SSR).
  const [greeting] = useState(() => {
    if (typeof window === "undefined") return "";
    const hour = new Date().getHours();
    if (hour < 12) return "Bom dia";
    if (hour < 18) return "Boa tarde";
    return "Boa noite";
  });

  // Etapa 024: literal recriado a cada render mudava a identidade do padrao e,
  // por tabela, a chave da consulta — periodo memoizado uma vez por montagem.
  const [defaultRange] = useState(() => ({
    from: subDays(new Date(), 6),
    to: new Date(),
  }));
  const [dateRange, setDateRange] = usePeriodoNaUrl(defaultRange);

  const [widgetOrder, setWidgetOrder] = useLocalStorage<string[]>(
    "dashboard-widget-order",
    ORDEM_PADRAO_WIDGETS,
  );

  // queryKey como constante de modulo: array literal e identidade nova a cada
  // render e reassina o canal (contrato em src/hooks/data/useRealtime.tsx).
  useRealtime({ table: "entregas", queryKey: DASHBOARD_ENTREGAS_QUERY_KEY });
  useRealtime({ table: "coletas", queryKey: DASHBOARD_COLETAS_QUERY_KEY });

  const {
    chartData,
    statusStats,
    isLoading: dadosLoading,
    isError: isErrorChart,
    refetch: combinedRefetch,
  } = useDashboardData(dateRange);

  const dashboardHasError =
    isErrorMetrics || isErrorAlerts || isErrorTransportadoras || isErrorChart;

  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  // Auto-refresh every 2 minutes
  useEffect(() => {
    const autoRefresh = setInterval(() => {
      refetchMetrics();
      refetchAlerts();
      combinedRefetch();
      setLastRefresh(new Date());
    }, 120000);
    return () => clearInterval(autoRefresh);
  }, [refetchMetrics, refetchAlerts, combinedRefetch]);

  const handleRefresh = () => {
    refetchMetrics();
    refetchAlerts();
    combinedRefetch();
    setLastRefresh(new Date());
  };
  const handleDateRangeChange = (range: DateRange | undefined) => {
    if (range) setDateRange(range);
  };

  const widgetDefinitions: Record<
    string,
    { size: DashboardWidget["size"]; render: () => React.ReactNode }
  > = {
    "xp-progress": {
      size: "full",
      render: () => (
        <WidgetErrorBoundary widgetName="XP Progress">
          {userLevel ? (
            <XPProgressBar
              currentXP={userLevel.current_xp}
              nextLevelXP={userLevel.level * 1000}
              level={userLevel.level}
            />
          ) : null}
        </WidgetErrorBoundary>
      ),
    },
    "kpi-pendentes": {
      size: "small",
      render: () => (
        <WidgetErrorBoundary widgetName="KPI Pendentes">
          {dadosLoading ? (
            <SkeletonKPICard />
          ) : (
            <KPICard
              title="Pendentes"
              value={statusStats.pendentes}
              icon={Clock}
              trend="neutral"
              status={statusStats.pendentes > 20 ? "warning" : "neutral"}
              target={100}
              performanceMode={performanceMode}
            />
          )}
        </WidgetErrorBoundary>
      ),
    },
    "kpi-transito": {
      size: "small",
      render: () => (
        <WidgetErrorBoundary widgetName="KPI Trânsito">
          {dadosLoading ? (
            <SkeletonKPICard />
          ) : (
            <KPICard
              title="Em Trânsito"
              value={statusStats.transito}
              icon={Truck}
              trend="neutral"
              status="neutral"
              target={100}
              performanceMode={performanceMode}
            />
          )}
        </WidgetErrorBoundary>
      ),
    },
    "kpi-finalizadas": {
      size: "small",
      render: () => (
        <WidgetErrorBoundary widgetName="KPI Finalizadas">
          {dadosLoading ? (
            <SkeletonKPICard />
          ) : (
            <KPICard
              title="Finalizadas"
              value={statusStats.finalizadas}
              icon={CheckCircle2}
              trend="neutral"
              status="success"
              target={100}
              performanceMode={performanceMode}
            />
          )}
        </WidgetErrorBoundary>
      ),
    },
    "kpi-problemas": {
      size: "small",
      render: () => (
        <WidgetErrorBoundary widgetName="KPI Problemas">
          {dadosLoading ? (
            <SkeletonKPICard />
          ) : (
            <KPICard
              title="Problemas"
              value={statusStats.problemas}
              icon={AlertTriangle}
              trend="neutral"
              status={statusStats.problemas > 0 ? "danger" : "neutral"}
              target={10}
              performanceMode={performanceMode}
            />
          )}
        </WidgetErrorBoundary>
      ),
    },
    "logistics-map": {
      size: "full",
      render: () => (
        <WidgetErrorBoundary widgetName="Mapa Logístico">
          <LogisticsMapWidget />
        </WidgetErrorBoundary>
      ),
    },
    "intelligence-widget": {
      size: "large",
      render: () => (
        <WidgetErrorBoundary widgetName="Inteligência">
          <IntelligentLogisticsWidget />
        </WidgetErrorBoundary>
      ),
    },
    "chart-performance": {
      size: "large",
      render: () => (
        <WidgetErrorBoundary widgetName="Gráfico Performance">
          {dadosLoading ? (
            <SkeletonChart />
          ) : (
            <Suspense
              fallback={
                <div className="h-[300px] w-full animate-pulse rounded-lg bg-muted" />
              }
            >
              <PerformanceChart
                title="Fluxo Operacional"
                subtitle="Volume de Carga em Tempo Real"
                data={chartData}
                dataKey="entregas"
                secondaryDataKey="coletas"
                performanceMode={performanceMode}
              />
            </Suspense>
          )}
        </WidgetErrorBoundary>
      ),
    },
    "alerts-panel": {
      size: "large",
      render: () => (
        <WidgetErrorBoundary widgetName="Alertas">
          <AlertsPanel
            alerts={alerts}
            isLoading={alertsLoading}
            onViewDetails={abrirAlerta}
            onDismiss={dispensarAlerta}
            dismissedCount={alertsOcultos}
            onRestoreDismissed={restaurarAlertas}
          />
        </WidgetErrorBoundary>
      ),
    },
    "quick-actions": {
      size: "full",
      render: () => (
        <WidgetErrorBoundary widgetName="Ações Rápidas">
          <QuickActions />
        </WidgetErrorBoundary>
      ),
    },
    "quick-quote": {
      size: "medium",
      render: () => (
        <WidgetErrorBoundary widgetName="Cotação Rápida">
          <QuickQuoteWidget />
        </WidgetErrorBoundary>
      ),
    },
    "transportadora-ranking": {
      size: "large",
      render: () => (
        <WidgetErrorBoundary widgetName="Ranking Transportadoras">
          <TransportadoraRanking
            transportadoras={transportadoras}
            isLoading={transportadorasLoading}
          />
        </WidgetErrorBoundary>
      ),
    },
    "delay-prediction": {
      size: "full",
      render: () => (
        <WidgetErrorBoundary widgetName="Predição Atrasos">
          <DelayPredictionPanel />
        </WidgetErrorBoundary>
      ),
    },
    "system-health": {
      size: "small",
      render: () => (
        <WidgetErrorBoundary widgetName="Saúde do Sistema">
          <SystemHealthWidget />
        </WidgetErrorBoundary>
      ),
    },
  };

  const widgets: DashboardWidget[] = widgetOrder
    .filter((id) => widgetDefinitions[id])
    .map((id) => ({ id, ...widgetDefinitions[id] }));

  const handleReorder = (newWidgets: DashboardWidget[]) =>
    setWidgetOrder(newWidgets.map((w) => w.id));
  const handleRemove = (id: string) =>
    setWidgetOrder(widgetOrder.filter((wid) => wid !== id));
  const handleAddWidget = (id: string) =>
    setWidgetOrder((ordem) => (ordem.includes(id) ? ordem : [...ordem, id]));
  const handleResetOrder = () => setWidgetOrder(ORDEM_PADRAO_WIDGETS);
  const widgetsParaAdicionar = widgetsDisponiveis(
    availableWidgets,
    widgetOrder,
    Object.keys(widgetDefinitions),
  );

  if (dashboardHasError) {
    return (
      <div className="px-4">
        <ErrorState
          title="Erro ao carregar o dashboard"
          description="Não foi possível carregar as métricas do dashboard. Tente novamente."
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header with responsive layout */}
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between px-2">
        <div className="space-y-2">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white flex items-center gap-4 tracking-tighter uppercase italic">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-primary to-primary/50 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
              <div className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border border-white/10 shadow-2xl transition-transform hover:scale-110">
                <Truck className="w-8 h-8 sm:w-10 sm:h-10 text-primary animate-pulse" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="drop-shadow-2xl italic bg-gradient-to-r from-white via-white to-white/60 bg-clip-text text-transparent">
                Loggi Flow Command
              </span>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                  <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                  <span className="text-xs font-black text-primary uppercase tracking-[0.3em]">
                    {greeting}! Operação em escala.
                  </span>
                </div>
              </div>
            </div>
          </h1>
        </div>

        {/* Actions - Scrollable on mobile */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0 scrollbar-none animate-in fade-in duration-500 delay-100">
          <div className="shrink-0">
            <DateRangePicker
              value={dateRange}
              onChange={handleDateRangeChange}
            />
          </div>
          <div className="shrink-0">
            <Button
              variant="outline"
              size="icon"
              aria-label="Atualizar dados"
              onClick={handleRefresh}
              className="h-9 w-9 sm:h-10 sm:w-10"
              title="Atualizar dados"
            >
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
          <div className="shrink-0">
            <RefreshTimer lastRefresh={lastRefresh} />
          </div>
          <div className="shrink-0">
            <div className="h-6 w-px bg-border hidden sm:block" />
          </div>
          {isEditMode && (
            <>
              <div className="shrink-0">
                <WidgetPicker
                  availableWidgets={widgetsParaAdicionar}
                  onAddWidget={handleAddWidget}
                />
              </div>
              <div className="shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetOrder}
                  className="whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4 sm:mr-2" />
                  <span className="hidden sm:inline">Resetar</span>
                </Button>
              </div>
            </>
          )}
          <div className="shrink-0">
            <Button
              variant={performanceMode ? "default" : "outline"}
              size="sm"
              onClick={() => setPerformanceMode(!performanceMode)}
              aria-label={
                performanceMode
                  ? "Desativar modo performance"
                  : "Ativar modo performance"
              }
              className={cn(
                "whitespace-nowrap transition-all duration-500",
                performanceMode
                  ? "bg-primary shadow-[0_0_20px_rgba(var(--primary-rgb),0.4)]"
                  : "",
              )}
            >
              <Zap
                className={cn(
                  "w-4 h-4 sm:mr-2",
                  performanceMode && "fill-current animate-pulse",
                )}
              />
              {/* O rotulo some no celular: o `aria-label` mantem o nome. */}
              <span className="hidden sm:inline">
                {performanceMode ? "Performance ON" : "Modo Performance"}
              </span>
            </Button>
          </div>
          <div className="shrink-0">
            <Button
              variant={isEditMode ? "default" : "outline"}
              size="sm"
              onClick={toggleEditMode}
              aria-label={
                isEditMode ? "Salvar personalizacao" : "Personalizar painel"
              }
              className="whitespace-nowrap"
            >
              <Settings2 className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">
                {isEditMode ? "Salvar" : "Personalizar"}
              </span>
            </Button>
          </div>
        </div>
      </div>

      <div className="animate-in fade-in duration-500 delay-150">
        <LiveStatusBar />
      </div>

      <div className="animate-in fade-in duration-500 delay-200">
        <FavoriteMetricsBar />
      </div>

      <div className="animate-in fade-in duration-500 delay-300">
        <DraggableDashboard
          widgets={widgets}
          isEditMode={isEditMode}
          onReorder={handleReorder}
          onRemove={handleRemove}
        />
      </div>
    </div>
  );
}
