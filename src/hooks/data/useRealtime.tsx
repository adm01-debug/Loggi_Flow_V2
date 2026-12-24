import { useEffect, useCallback, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
} from "@supabase/supabase-js";

// Simple internal debounce function to avoid external dependencies
function debounce<Args extends unknown[]>(
  func: (...args: Args) => void,
  wait: number,
): (...args: Args) => void;
function debounce<T extends (...args: never[]) => void>(
  func: T,
  wait: number,
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

// Memória de canais já registrados no cliente para evitar colisão de tópicos.
// O supabase-js reusa o canal pelo "topic": dois hooks ouvindo a mesma tabela
// com o mesmo tópico fazem `.on()` após `.subscribe()` e estouram a página.
const channelTopicRegistry = new Set<string>();

function isChannelTopicTaken(topic: string): boolean {
  return channelTopicRegistry.has(topic);
}

// contador global para gerar um id de tópico único por invocação do hook
let hookInstanceCounter = 0;
const hookInstanceId = (): string => {
  let candidate: string;
  // Pular ids ainda registrados evita colisão mesmo quando o contador for
  // zerado (ex.: reload de módulo em HMR) com registros ainda vivos.
  do {
    hookInstanceCounter += 1;
    candidate = `hook-${hookInstanceCounter}`;
  } while (isChannelTopicTaken(candidate));
  channelTopicRegistry.add(candidate);
  return candidate;
};

function releaseChannelTopic(topic: string): void {
  channelTopicRegistry.delete(topic);
}

// Memory-efficient LRU cache for realtime payloads
const payloadCache = new Map<string, string>();
const MAX_CACHE_SIZE = 50;

function isDuplicatePayload(table: string, payload: unknown): boolean {
  const hash = JSON.stringify(payload);
  if (payloadCache.get(table) === hash) return true;

  payloadCache.set(table, hash);
  if (payloadCache.size > MAX_CACHE_SIZE) {
    const firstKey = payloadCache.keys().next().value;
    if (firstKey) payloadCache.delete(firstKey);
  }
  return false;
}

/**
 * Tabelas que estão na publication `supabase_realtime` do banco oficial — medido
 * em 2026-12-02 em `origin/contexto:docs/contexto/supabase/realtime.md`.
 *
 * Assinar uma tabela **fora** desta lista não dá erro: o canal fica
 * `SUBSCRIBED` e simplesmente nunca recebe evento. Era o caso de `coletas`
 * (removida da publication pela migration `20260403174014`), `audit_logs` e
 * `user_levels`: cinco telas assinavam e nenhuma atualizava sozinha
 * (`Coletas.tsx`, `Index.tsx`, `RastreamentoMotorista.tsx`, `AuditTrailViewer.tsx`,
 * `Ranking.tsx`). Por isso existe o `pollIntervalMs` abaixo.
 */
export const REALTIME_PUBLISHED_TABLES = new Set([
  "cotacoes_multicanal",
  "entregas",
  "nexus_tactical_logs",
  "notifications",
  "risk_zones",
]);

/** Intervalo do refetch de reserva para tabela fora da publication. */
export const REALTIME_FALLBACK_POLL_MS = 60_000;

/** `true` quando a tabela recebe evento de realtime de verdade. */
export function isRealtimePublished(table: string): boolean {
  return REALTIME_PUBLISHED_TABLES.has(table);
}

type PostgresChangesEvent = "INSERT" | "UPDATE" | "DELETE" | "*";

interface UseRealtimeOptions<T> {
  table: string;
  schema?: string;
  event?: PostgresChangesEvent;
  filter?: string;
  queryKey?: string[];
  onInsert?: (payload: T) => void;
  onUpdate?: (payload: { old: T; new: T }) => void;
  onDelete?: (payload: T) => void;
  enabled?: boolean;
  /**
   * Chamado pelo refetch de reserva (polling) quando a tabela não está na
   * publication. Normalmente é o mesmo `refetch` usado nos callbacks de evento.
   * Precisa ser referência estável (`useCallback`), como os outros callbacks.
   */
  onPoll?: () => void;
  /**
   * Refetch de reserva, em ms, para tabela que não está na publication
   * (`REALTIME_PUBLISHED_TABLES`). Padrão: `REALTIME_FALLBACK_POLL_MS`.
   * `0` desliga o fallback. Tabela publicada ignora este valor — o evento chega.
   */
  pollIntervalMs?: number;
}

// CONTRATO DE ESTABILIDADE: `queryKey`, `onInsert`, `onUpdate` e `onDelete`
// precisam ser referencias estaveis — constante de modulo para o array, `useCallback`
// para os callbacks (exemplo bom: src/hooks/logistics/useUnifiedTracking.tsx).
// O hook guarda esses valores em ref (ver `cbRef` abaixo), entao NAO e a assinatura
// do canal que quebra; o custo de passar arrow inline e o chamador pagar um render a
// mais sem necessidade e, pior, o `queryKey` literal nunca casar por identidade ao
// invalidar. O canal tambem deixa de ser derrubado a cada render do pai.
export function useRealtime<T = Record<string, unknown>>({
  table,
  schema = "public",
  event = "*",
  filter,
  queryKey,
  onInsert,
  onUpdate,
  onDelete,
  enabled = true,
  onPoll,
  pollIntervalMs = REALTIME_FALLBACK_POLL_MS,
}: UseRealtimeOptions<T>) {
  const queryClient = useQueryClient();
  const channelRef = useRef<RealtimeChannel | null>(null);
  // O canal e publicado em estado para poder ser devolvido pelo hook (o React
  // Compiler proibe ler ref durante o render). A ref segue controlando o
  // cleanup para nao depender do array de deps.
  const [channel, setChannel] = useState<RealtimeChannel | null>(null);
  // Tópico único por invocação: evita que dois hooks na mesma tabela colidam
  // no mesmo canal do supabase-js (que reusa canal por topic).
  const topicRef = useRef(hookInstanceId());

  // Estabiliza os valores que chegam inline (callbacks e queryKey).
  // Atualizado sem deps → sempre reflete o valor do render atual,
  // sem incluir onInsert/onUpdate/onDelete/queryKey nas deps do useCallback.
  const cbRef = useRef({ onInsert, onUpdate, onDelete, queryKey, onPoll });
  useEffect(() => {
    cbRef.current = { onInsert, onUpdate, onDelete, queryKey, onPoll };
  });

  // Optimized invalidation with debounce to prevent rapid-fire refetches
  const debouncedInvalidate = useRef(
    debounce((keys: string[]) => {
      // Invalidate specific keys
      keys.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));

      // Force refresh for core dashboard components if relevant
      queryClient.invalidateQueries({ queryKey: ["notifications"] });

      // Sync Gamification XP/Score on critical updates
      if (
        keys.some((k) => ["entregas", "coletas", "ocorrencias"].includes(k))
      ) {
        queryClient.invalidateQueries({ queryKey: ["userLevel"] });
      }

      // Provide haptic feedback if supported for real-time updates
      if ("vibrate" in navigator) {
        navigator.vibrate(5);
      }
    }, 1500),
  ).current;

  const handleChange = useCallback(
    (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
      // Avoid processing identical sequential payloads (e.g., from multiple subscriptions)
      if (isDuplicatePayload(table, payload.new || payload.old)) return;

      const {
        onInsert: cb_onInsert,
        onUpdate: cb_onUpdate,
        onDelete: cb_onDelete,
        queryKey: cb_queryKey,
      } = cbRef.current;

      if (cb_queryKey) {
        queryClient.invalidateQueries({ queryKey: cb_queryKey });

        // Specifically invalidate dashboard metrics if related tables change
        if (
          [
            "entregas",
            "coletas",
            "ocorrencias",
            "ai_delay_predictions",
          ].includes(table)
        ) {
          debouncedInvalidate(["dashboard-metrics", "recent-alerts"]);
        }
      }

      switch (payload.eventType) {
        case "INSERT":
          cb_onInsert?.(payload.new as T);
          break;
        case "UPDATE":
          cb_onUpdate?.({ old: payload.old as T, new: payload.new as T });
          break;
        case "DELETE":
          cb_onDelete?.(payload.old as T);
          break;
      }
    },
    [queryClient, table, debouncedInvalidate],
  );

  useEffect(() => {
    if (!enabled) return;

    let attempt = 0;
    let cleanup: (() => void) | null = null;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const topic = `realtime:${table}:${topicRef.current}`;
    const topicId = topicRef.current;

    const connect = () => {
      const channelConfig = {
        event,
        schema,
        table,
        ...(filter && { filter }),
      } as { event: "*"; schema: "public"; table: string; filter?: string };

      const channel = supabase
        .channel(attempt !== 0 ? `${topic}:${attempt}` : topic)
        .on("postgres_changes", channelConfig, handleChange)
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            attempt = 0; // reset on healthy connection
          }
          if (
            status === "CHANNEL_ERROR" ||
            status === "TIMED_OUT" ||
            status === "CLOSED"
          ) {
            if (cancelled) return;
            const delay = Math.min(1000 * 2 ** attempt, 30_000);
            attempt += 1;
            retryTimer = setTimeout(() => {
              if (!cancelled) {
                supabase.removeChannel(channel);
                connect();
              }
            }, delay);
          }
        });

      channelRef.current = channel;
      setChannel(channel);
      cleanup = () => {
        if (retryTimer) clearTimeout(retryTimer);
        supabase.removeChannel(channel);
      };
    };

    connect();

    return () => {
      cancelled = true;
      cleanup?.();
      channelRef.current = null;
      setChannel(null);
      releaseChannelTopic(topicId);
    };
  }, [table, schema, event, filter, enabled, handleChange]);

  // Fallback de polling para tabela fora da publication: sem isto a tela fica
  // parada para sempre, porque o canal conecta e nunca recebe evento. Só roda
  // com a aba visível, para não gastar requisição em segundo plano.
  const precisaPolling =
    enabled && pollIntervalMs > 0 && !isRealtimePublished(table);
  useEffect(() => {
    if (!precisaPolling) return;

    const refetch = () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      )
        return;
      const { queryKey: cb_queryKey, onPoll: cb_onPoll } = cbRef.current;
      if (cb_queryKey) queryClient.invalidateQueries({ queryKey: cb_queryKey });
      cb_onPoll?.();
    };

    const timer = setInterval(refetch, pollIntervalMs);
    return () => clearInterval(timer);
  }, [precisaPolling, pollIntervalMs, queryClient]);

  return {
    channel,
    /** `true` quando a tela depende do refetch de reserva, não de evento. */
    usandoPolling: precisaPolling,
  };
}

// Hook para múltiplas tabelas
type RealtimeTableConfig<T> = Omit<UseRealtimeOptions<T>, "enabled">;

export function useMultiTableRealtime<T = Record<string, unknown>>(
  tables: RealtimeTableConfig<T>[],
  enabled = true,
) {
  const queryClient = useQueryClient();
  const channelsRef = useRef<RealtimeChannel[]>([]);
  const tablesKey = JSON.stringify(tables.map((t) => t.table));
  // `useState` com inicializador preguicoso: identidade estavel por instancia
  // sem ler ref durante o render.
  const [multiTopicId] = useState(hookInstanceId);

  useEffect(() => {
    if (!enabled) return;

    tables.forEach((config) => {
      const channelConfig = {
        event: config.event || "*",
        schema: config.schema || "public",
        table: config.table,
        ...(config.filter && { filter: config.filter }),
      } as { event: "*"; schema: "public"; table: string; filter?: string };

      const channel = supabase
        .channel(`realtime:${config.table}:${multiTopicId}`)
        .on(
          "postgres_changes",
          channelConfig,
          (
            payload: RealtimePostgresChangesPayload<Record<string, unknown>>,
          ) => {
            if (config.queryKey) {
              queryClient.invalidateQueries({ queryKey: config.queryKey });
            }

            switch (payload.eventType) {
              case "INSERT":
                config.onInsert?.(payload.new as T);
                break;
              case "UPDATE":
                config.onUpdate?.({
                  old: payload.old as T,
                  new: payload.new as T,
                });
                break;
              case "DELETE":
                config.onDelete?.(payload.old as T);
                break;
            }
          },
        )
        .subscribe();

      channelsRef.current.push(channel);
    });

    return () => {
      channelsRef.current.forEach((channel) => {
        supabase.removeChannel(channel);
      });
      channelsRef.current = [];
      releaseChannelTopic(multiTopicId);
    };
    // `tablesKey` e a forma serializada e estavel de `tables`; `multiTopicId`
    // vem de um ref e so muda quando o topico e re-adquirido.
    // `tablesKey` e a forma serializada e estavel de `tables`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tablesKey, enabled, queryClient, multiTopicId]);
}

export default useRealtime;
