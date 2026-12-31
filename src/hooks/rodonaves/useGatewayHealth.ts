import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { gatewayDescontinuado } from "@/lib/rodonaves/capabilities";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { invokeEdge } from "@/lib/edgeClient";

/** Resultado bruto de uma verificação de gateway retornado pela edge function. */
export interface GatewayCheck {
  gateway: string;
  online: boolean;
  httpStatus: number;
  latencyMs: number;
  error?: string;
}

export interface GatewayHealthResult {
  checkedAt: string;
  online: number;
  offline: number;
  total: number;
  persisted: boolean;
  gateways: GatewayCheck[];
}

/** Linha persistida do histórico de disponibilidade. */
export interface GatewayHealthRow {
  id: string;
  gateway: string;
  online: boolean;
  http_status: number;
  latency_ms: number;
  error_message: string | null;
  checked_at: string;
}

/** Agregado por gateway calculado a partir do histórico. */
export interface GatewayUptime {
  gateway: string;
  checks: number;
  uptimePct: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  lastOnline: boolean;
  lastCheckedAt: string;
  /** Motivo da ultima linha quando ela nao esta no ar (E168: "sem cadastro"). */
  ultimoErro?: string | null;
}

const HISTORY_KEY = ["rte-gateway-health", "history"] as const;

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.ceil((p / 100) * sorted.length) - 1,
  );
  return sorted[Math.max(0, index)];
}

/** Agrega o histórico bruto em métricas por gateway (uptime, latência média e P95). */
export function aggregateUptime(rows: GatewayHealthRow[]): GatewayUptime[] {
  const buckets = new Map<string, GatewayHealthRow[]>();
  for (const row of rows) {
    const list = buckets.get(row.gateway);
    if (list) list.push(row);
    else buckets.set(row.gateway, [row]);
  }

  return Array.from(buckets.entries())
    .map(([gateway, list]) => {
      // O histórico chega ordenado do mais recente para o mais antigo.
      const ordered = [...list].sort(
        (a, b) =>
          new Date(b.checked_at).getTime() - new Date(a.checked_at).getTime(),
      );
      const latencies = ordered.map((r) => r.latency_ms);
      const onlineCount = ordered.filter((r) => r.online).length;
      return {
        gateway,
        checks: ordered.length,
        uptimePct: ordered.length ? (onlineCount / ordered.length) * 100 : 0,
        avgLatencyMs: latencies.length
          ? Math.round(
              latencies.reduce((sum, v) => sum + v, 0) / latencies.length,
            )
          : 0,
        p95LatencyMs: Math.round(percentile(latencies, 95)),
        lastOnline: ordered[0]?.online ?? false,
        lastCheckedAt: ordered[0]?.checked_at ?? "",
        ultimoErro: ordered[0]?.error_message ?? null,
      };
    })
    .sort((a, b) => a.uptimePct - b.uptimePct);
}

/** Gateway com queda sustentada (todas as verificações da janela offline). */
export interface GatewayDowntime {
  gateway: string;
  checks: number;
  last_checked_at: string;
  last_error: string | null;
}

/**
 * Mesma regra de `rte_gateway_sustained_downtime` (só o service_role a executa):
 * gateway com 2 ou mais verificações na janela, todas offline. `rows` já vem
 * filtrado pela janela.
 */
export function quedasSustentadas(rows: GatewayHealthRow[]): GatewayDowntime[] {
  const porGateway = new Map<string, GatewayHealthRow[]>();
  for (const row of rows) {
    const list = porGateway.get(row.gateway);
    if (list) list.push(row);
    else porGateway.set(row.gateway, [row]);
  }

  return Array.from(porGateway.entries())
    .filter(([, list]) => list.length >= 2 && list.every((r) => !r.online))
    .map(([gateway, list]) => {
      const ultima = list.reduce((a, b) =>
        new Date(b.checked_at).getTime() > new Date(a.checked_at).getTime()
          ? b
          : a,
      );
      return {
        gateway,
        checks: list.length,
        last_checked_at: ultima.checked_at,
        last_error: ultima.error_message,
      };
    });
}

/** Janela do alerta de queda sustentada, em horas. */
const JANELA_QUEDA_HORAS = 2;

async function lerHistorico(horas: number): Promise<GatewayHealthRow[]> {
  const since = new Date(Date.now() - horas * 3_600_000).toISOString();
  const { data, error } = await supabase
    .from("rte_gateway_health")
    .select(
      "id, gateway, online, http_status, latency_ms, error_message, checked_at",
    )
    .gte("checked_at", since)
    .order("checked_at", { ascending: false })
    .limit(2000);
  if (error) throw error;

  return (data ?? []) as GatewayHealthRow[];
}

/**
 * Separa o histórico entre gateways em operação e descontinuados. Registros
 * antigos de gateways que saíram de operação continuam no banco, mas não podem
 * contar como queda nem alimentar o SLO.
 */
export function separarDescontinuados(rows: GatewayHealthRow[]): {
  ativos: GatewayHealthRow[];
  descontinuados: GatewayHealthRow[];
} {
  const ativos: GatewayHealthRow[] = [];
  const descontinuados: GatewayHealthRow[] = [];
  for (const row of rows) {
    if (gatewayDescontinuado(row.gateway)) descontinuados.push(row);
    else ativos.push(row);
  }
  return { ativos, descontinuados };
}

/**
 * Histórico + execução manual do health-check dos gateways da Rodonaves.
 * O histórico é somente leitura no cliente; a gravação ocorre no backend.
 */
export function useGatewayHealth(hours = 24) {
  const queryClient = useQueryClient();

  const downtime = useQuery({
    queryKey: [...HISTORY_KEY, "downtime"],
    queryFn: async (): Promise<GatewayDowntime[]> =>
      quedasSustentadas(await lerHistorico(JANELA_QUEDA_HORAS)),
    staleTime: QUERY_STALE_TIME.DASHBOARD,
    gcTime: 300_000,
  });

  const history = useQuery({
    queryKey: [...HISTORY_KEY, hours],
    queryFn: () => lerHistorico(hours),
    staleTime: QUERY_STALE_TIME.DASHBOARD,
    gcTime: 300_000,
  });

  const runCheck = useMutation({
    mutationFn: async (): Promise<GatewayHealthResult> => {
      const data = await invokeEdge("rodonaves-api", {
        action: "health-all",
        persist: true,
      });
      const payload = data as {
        success?: boolean;
        data?: GatewayHealthResult;
        error?: string;
      };
      if (!payload?.success || !payload.data) {
        throw new Error(payload?.error ?? "Falha ao verificar os gateways");
      }
      return payload.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: HISTORY_KEY }),
    onError: (e) =>
      toast.error(
        "Erro: " + descreverFalha(e, "verificar a saúde dos gateways"),
      ),
  });

  const { ativos, descontinuados } = separarDescontinuados(history.data ?? []);

  return {
    history: ativos,
    knownOffline: aggregateUptime(descontinuados),
    uptime: aggregateUptime(ativos),
    downtime: (downtime.data ?? []).filter(
      (item) => !gatewayDescontinuado(item.gateway),
    ),
    downtimeError: downtime.error as Error | null,
    isLoading: history.isLoading,
    error: history.error as Error | null,
    refetch: history.refetch,
    runCheck,
  };
}
