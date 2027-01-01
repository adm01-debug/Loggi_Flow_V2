import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { useExecutiveMetrics } from "@/hooks/analytics/useExecutiveMetrics";
import { QUERY_KEYS } from "@/lib/queryKeys";
import { QUERY_STALE_TIME, QUERY_REFETCH_INTERVAL } from "@/lib/queryConfig";
import { log } from "@/utils/logSeguro";

export interface DashboardMetrics {
  totalColetas: number;
  coletasPendentes: number;
  coletasEmTransito: number;
  coletasFinalizadas: number;
  coletasComDivergencia: number;
  totalEntregas: number;
  entregasPendentes: number;
  entregasEmTransito: number;
  entregasFinalizadas: number;
  entregasComOcorrencia: number;
  otifRate: number;
  tempoMedioColeta: number;
  taxaOcorrencias: number;
  taxaEntregaNoPrazo: number;
  alertasCriticos: number;
  coletasAtrasadas: number;
  divergenciasAltas: number;
  lastSync: string;
  totalVolume: number;
  valorTotalFrete: number;
}

export interface RecentAlert {
  id: string;
  type:
    | "coleta_atrasada"
    | "divergencia"
    | "ocorrencia"
    | "prazo_critico"
    | "ia_previsao"
    // Tipos gravados por `public.rebuild_sla_alerts()` em `sla_alerts.alert_type`.
    | "near_deadline"
    | "violated"
    | "status_stuck";
  message: string;
  severity: "warning" | "error" | "info";
  createdAt: string;
  entityId?: string;
  entityType?: "coleta" | "entrega" | "cotacao";
  delta?: number;
  /**
   * So nos alertas de IA: niveis de risco que o alerta cobre. A dispensa grava
   * todos e o alerta some quando todos foram dispensados; sem isto, vale o `id`.
   */
  chavesDispensa?: string[];
}

export const MAXIMO_ALERTAS = 15;

const primeirosAlertas = (todos: RecentAlert[]) =>
  todos.slice(0, MAXIMO_ALERTAS);

/**
 * `sla_alerts.severity` fala `info|warning|critical`; o painel fala `info|warning|error`.
 * Sem tradução, um alerta `critical` caía no estilo `info` (azul) do AlertsPanel.
 */
export function severidadeSla(valor: string | null): RecentAlert["severity"] {
  if (valor === "critical" || valor === "error") return "error";
  if (valor === "warning") return "warning";
  return "info";
}

interface PredictionData {
  probabilidade_atraso: number;
  numero: string;
  tipo: string;
  risco: "critico" | "alto" | "medio" | "baixo";
}

export function useDashboardMetrics() {
  const { user } = useAuth();
  const { avgCollectionTime } = useExecutiveMetrics();

  return useQuery({
    queryKey: QUERY_KEYS.analytics.dashboard,
    queryFn: async (): Promise<DashboardMetrics> => {
      const { data: rpcData, error } = await supabase.rpc(
        "get_dashboard_metrics",
      );

      if (error) {
        throw error;
      }

      // Atrasada é coleta pendente com a data prevista já vencida. Antes o painel
      // calculava 10% das pendentes, número inventado apresentado como medição.
      const { count: coletasAtrasadas } = await supabase
        .from("coletas")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null)
        .in("status", ["aguardando_liberacao", "solicitada"])
        .not("data_prevista_coleta", "is", null)
        .lt("data_prevista_coleta", new Date().toISOString());

      const data = rpcData as {
        totalColetas: number;
        coletasPendentes: number;
        coletasEmTransito: number;
        coletasFinalizadas: number;
        coletasComDivergencia: number;
        totalEntregas: number;
        entregasPendentes: number;
        entregasEmTransito: number;
        entregasFinalizadas: number;
        entregasComOcorrencia: number;
        otifRate: number;
        totalVolume: number;
        valorTotalFrete: number;
        lastSync: string;
      };

      return {
        totalColetas: data.totalColetas || 0,
        coletasPendentes: data.coletasPendentes || 0,
        coletasEmTransito: data.coletasEmTransito || 0,
        coletasFinalizadas: data.coletasFinalizadas || 0,
        coletasComDivergencia: data.coletasComDivergencia || 0,
        totalEntregas: data.totalEntregas || 0,
        entregasPendentes: data.entregasPendentes || 0,
        entregasEmTransito: data.entregasEmTransito || 0,
        entregasFinalizadas: data.entregasFinalizadas || 0,
        entregasComOcorrencia: data.entregasComOcorrencia || 0,
        otifRate: data.otifRate || 0,
        totalVolume: data.totalVolume || 0,
        valorTotalFrete: data.valorTotalFrete || 0,
        lastSync: data.lastSync || new Date().toISOString(),
        taxaOcorrencias:
          data.totalEntregas > 0
            ? (data.entregasComOcorrencia / data.totalEntregas) * 100
            : 0,
        taxaEntregaNoPrazo: data.otifRate ?? 0,
        tempoMedioColeta: avgCollectionTime.data ?? 0,
        alertasCriticos:
          (data.coletasComDivergencia || 0) + (data.entregasComOcorrencia || 0),
        coletasAtrasadas: coletasAtrasadas ?? 0,
        divergenciasAltas: data.coletasComDivergencia || 0,
      } as DashboardMetrics;
    },
    staleTime: QUERY_STALE_TIME.DASHBOARD,
    refetchInterval: QUERY_REFETCH_INTERVAL.DASHBOARD,
    refetchIntervalInBackground: false,
    enabled: !!user?.id,
  });
}

/** `selecionar` roda sobre a lista inteira, antes do corte do painel. */
export function useRecentAlerts<T = RecentAlert[]>(
  selecionar?: (todos: RecentAlert[]) => T,
) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["recent-alerts", user?.id],
    queryFn: async (): Promise<RecentAlert[]> => {
      const now = new Date();
      const sixHoursAgo = new Date(
        now.getTime() - 6 * 60 * 60 * 1000,
      ).toISOString();

      const [coletasRes, entregasRes, predictionsRes, slaAlertsRes] =
        await Promise.all([
          supabase
            .from("coletas")
            .select(
              "id, numero_coleta, status, divergencia_percentual, created_at",
            )
            .is("deleted_at", null)
            .not("status", "in", '("finalizada","conferencia_ok")')
            .limit(200),
          supabase
            .from("entregas")
            .select("id, numero_entrega, status, created_at")
            .is("deleted_at", null)
            .eq("status", "ocorrencia")
            .limit(200),
          supabase
            .from("ai_delay_predictions")
            .select("*")
            .gte("analyzed_at", sixHoursAgo)
            .in("risco", ["alto", "critico"])
            .limit(10),
          supabase
            .from("sla_alerts")
            .select("*")
            .is("resolved_at", null)
            .limit(10),
        ]);

      const alerts: RecentAlert[] = [];

      if (coletasRes.error)
        log.error("useRecentAlerts coletas:", coletasRes.error.message);
      if (entregasRes.error)
        log.error("useRecentAlerts entregas:", entregasRes.error.message);

      coletasRes.data?.forEach((coleta) => {
        const created = new Date(coleta.created_at);
        const hoursElapsed =
          (now.getTime() - created.getTime()) / (1000 * 60 * 60);

        if (hoursElapsed > 48) {
          alerts.push({
            id: `coleta-atrasada-${coleta.id}`,
            type: "coleta_atrasada",
            message: `Coleta ${coleta.numero_coleta} está há mais de 48h sem finalizar`,
            severity: "error",
            createdAt: coleta.created_at,
            entityId: coleta.id,
            entityType: "coleta",
          });
        } else if (hoursElapsed > 36) {
          alerts.push({
            id: `coleta-prazo-${coleta.id}`,
            type: "prazo_critico",
            message: `Coleta ${coleta.numero_coleta} próxima do prazo crítico`,
            severity: "warning",
            createdAt: coleta.created_at,
            entityId: coleta.id,
            entityType: "coleta",
          });
        }

        if (
          coleta.divergencia_percentual &&
          coleta.divergencia_percentual > 5
        ) {
          alerts.push({
            id: `divergencia-${coleta.id}`,
            type: "divergencia",
            message: `Coleta ${coleta.numero_coleta} com divergência de ${coleta.divergencia_percentual}%`,
            severity: coleta.divergencia_percentual > 10 ? "error" : "warning",
            createdAt: coleta.created_at,
            entityId: coleta.id,
            entityType: "coleta",
          });
        }
      });

      entregasRes.data?.forEach((entrega) => {
        alerts.push({
          id: `ocorrencia-${entrega.id}`,
          type: "ocorrencia",
          message: `Entrega ${entrega.numero_entrega} com ocorrência pendente`,
          severity: "error",
          createdAt: entrega.created_at,
          entityId: entrega.id,
          entityType: "entrega",
        });
      });

      predictionsRes.data?.forEach((pred) => {
        const p = pred.prediction_data as unknown as PredictionData;
        // Cada analise cria outra linha: a dispensa vale por item e nivel de
        // risco. O critico cobre o alto, para nao voltar quando o risco cai.
        const item = `ia-risco-${pred.entity_type}-${pred.entity_id}`;
        alerts.push({
          id: `ia-pred-${pred.id}`,
          chavesDispensa:
            p.risco === "critico"
              ? [`${item}-alto`, `${item}-critico`]
              : [`${item}-alto`],
          type: "ia_previsao",
          message: `IA prevê ${p.probabilidade_atraso}% de atraso em ${p.numero} (${p.tipo})`,
          severity: p.risco === "critico" ? "error" : "warning",
          createdAt: pred.analyzed_at || new Date().toISOString(),
          entityId: pred.entity_id,
          entityType: pred.entity_type as "coleta" | "entrega",
          delta: p.probabilidade_atraso,
        });
      });

      slaAlertsRes.data?.forEach((alert) => {
        alerts.push({
          id: `sla-${alert.id}`,
          type: alert.alert_type as RecentAlert["type"],
          message: alert.message || `Violação de SLA detectada`,
          // `sla_alerts.severity` usa o vocabulário do banco (info/warning/critical);
          // o painel só conhece info/warning/error.
          severity: severidadeSla(alert.severity),
          createdAt: alert.created_at || now.toISOString(),
          entityId: alert.freight_id,
          entityType: "entrega",
        });
      });

      // Add variation alerts for freights
      const { data: cotacoesVariacao } = await supabase
        .from("cotacoes_multicanal")
        .select(
          "id, valor_cotado, transportadora_id, transportadora:transportadoras(nome_fantasia), created_at, status, workflow_logs",
        )
        .order("created_at", { ascending: false })
        .limit(10);

      // Variacao real: desvio percentual do valor cotado contra a media das
      // ultimas cotacoes. Sem base minima (3 valores) nao da para afirmar
      // variacao, entao nenhum alerta e gerado.
      const valoresCotados = (cotacoesVariacao ?? [])
        .map((c) => c.valor_cotado || 0)
        .filter((v) => v > 0);
      const mediaCotacoes =
        valoresCotados.length >= 3
          ? valoresCotados.reduce((s, v) => s + v, 0) / valoresCotados.length
          : null;

      cotacoesVariacao?.forEach((c) => {
        const val = c.valor_cotado || 0;
        if (mediaCotacoes !== null && val > 0) {
          const desvio = Math.round(
            (Math.abs(val - mediaCotacoes) / mediaCotacoes) * 100,
          );
          if (desvio > 30) {
            const lado = val > mediaCotacoes ? "acima" : "abaixo";
            alerts.push({
              id: `variacao-frete-${c.id}`,
              type: "divergencia",
              message: `Frete da ${c.transportadora?.nome_fantasia || "Transp."} ${desvio}% ${lado} da média das últimas cotações`,
              severity: "warning",
              createdAt: c.created_at,
              entityId: c.id,
              delta: desvio,
              entityType: "cotacao",
            });
          }
        }

        // Monitoring failures
        if (c.status === "falhou") {
          alerts.push({
            id: `falha-frete-${c.id}`,
            type: "ocorrencia",
            message: `Falha na integração de cotação com ${c.transportadora?.nome_fantasia}`,
            severity: "error",
            createdAt: c.created_at,
            entityId: c.id,
            entityType: "cotacao",
          });
        }
      });

      return alerts.sort((a, b) => {
        const severityOrder = { error: 0, warning: 1, info: 2 } as Record<
          string,
          number
        >;
        const severityA = severityOrder[a.severity] ?? 2;
        const severityB = severityOrder[b.severity] ?? 2;
        if (severityA !== severityB) {
          return severityA - severityB;
        }
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });
    },
    select: selecionar ?? (primeirosAlertas as (todos: RecentAlert[]) => T),
    staleTime: QUERY_STALE_TIME.DYNAMIC,
    refetchInterval: QUERY_REFETCH_INTERVAL.NOTIFICATIONS,
    refetchIntervalInBackground: false,
    enabled: !!user?.id,
  });
}

export function useTransportadoraPerformance() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["transportadora-performance", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transportadoras_publicas")
        .select(
          "id, nome_fantasia, score_performance, prazo_medio_dias, homologada",
        )
        .is("deleted_at", null)
        .eq("homologada", true)
        .order("score_performance", { ascending: false })
        .limit(5);

      if (error) throw error;

      return (data ?? []).flatMap((t) =>
        t.id != null && t.nome_fantasia != null
          ? [{
              id: t.id,
              nome_fantasia: t.nome_fantasia,
              score_performance: t.score_performance,
              prazo_medio_dias: t.prazo_medio_dias,
              homologada: t.homologada,
            }]
          : [],
      );
    },
    staleTime: QUERY_STALE_TIME.STATIC,
    enabled: !!user?.id,
  });
}
