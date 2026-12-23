import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/**
 * Chaves de idempotência dos webhooks aceitos (`webhook_events_processed`), gravadas por
 * `lalamove-webhook` e `rodonaves-webhook` antes de agir sobre o pedido. A tabela é a
 * prova de "este evento já foi tratado" — quando a transportadora reenvia, o que
 * impede a segunda mudança de status — e nenhuma tela a lia.
 *
 * O `payload` é o corpo cru do webhook e pode ter nome de recebedor: o hook NÃO o
 * devolve (só provedor, id do evento e horário). Leitura: policy `has_role(admin)`.
 */
export interface EventoProcessado {
  id: string;
  eventId: string;
  provedor: string;
  processadoEm: string;
}

export interface ResumoEventos {
  eventos: EventoProcessado[];
  total: number;
  porProvedor: Record<string, number>;
}

const LIMITE = 50;

export function mapearEvento(r: Record<string, unknown>): EventoProcessado {
  return {
    id: String(r.id),
    eventId: String(r.event_id ?? ""),
    provedor: String(r.provider ?? "desconhecido"),
    processadoEm: String(r.processed_at ?? ""),
  };
}

export function useWebhookEventsProcessed() {
  return useQuery({
    queryKey: ["webhook-events-processed"],
    queryFn: async (): Promise<ResumoEventos> => {
      const { data, error, count } = await supabase
        .from("webhook_events_processed")
        .select("id, event_id, provider, processed_at", { count: "exact" })
        .order("processed_at", { ascending: false })
        .limit(LIMITE);
      if (error) throw error;
      const eventos = (data ?? []).map((r) =>
        mapearEvento(r as Record<string, unknown>),
      );
      const porProvedor: Record<string, number> = {};
      for (const e of eventos)
        porProvedor[e.provedor] = (porProvedor[e.provedor] ?? 0) + 1;
      return { eventos, total: count ?? eventos.length, porProvedor };
    },
    staleTime: QUERY_STALE_TIME.DYNAMIC,
  });
}
