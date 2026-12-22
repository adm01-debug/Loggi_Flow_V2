import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import type { Database } from "@/integrations/supabase/types";

type EntregaStatus = Database["public"]["Enums"]["entrega_status"];

export interface TimelineEvent {
  id: string;
  delivery_id: string;
  from_status: string | null;
  to_status: string;
  notes: string | null;
  created_at: string;
  action_by?: string;
  action_by_user?: {
    full_name: string | null;
    avatar_url: string | null;
  };
}

/**
 * Mensagem de falha de um UPDATE em `entregas`, ou null se gravou. A policy de
 * UPDATE exige admin: quando o RLS filtra, o PostgREST devolve `error: null`
 * com zero linhas, e a tela avisava sucesso sem ter salvado.
 */
function erroDeEscrita(
  error: { message: string } | null,
  count: number | null,
  acao: string,
): string | null {
  if (error) return error.message;
  try {
    assertGravou(count, acao);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/**
 * Etapa 132 do plano de contratos: o historico e as tres escritas em
 * `entregas` que moravam em `ExpeditionDetailsDialog.tsx` passam a viver aqui.
 * O componente so desenha e decide o que avisar.
 */
export function useExpeditionDetails(
  deliveryId: string | undefined,
  ativo: boolean,
) {
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const recarregarTimeline = useCallback(async () => {
    if (!deliveryId) return;
    setLoadingTimeline(true);
    const { data, error } = await supabase
      .from("kanban_history")
      .select("*")
      .eq("delivery_id", deliveryId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error || !data) {
      setTimeline([]);
      setLoadingTimeline(false);
      return;
    }

    const events = data as (TimelineEvent & { action_by?: string })[];
    const userIds = Array.from(
      new Set(events.map((e) => e.action_by).filter(Boolean) as string[]),
    );
    if (userIds.length === 0) {
      setTimeline(events);
      setLoadingTimeline(false);
      return;
    }

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url")
      .in("id", userIds)
      // Um perfil por id da lista de eventos: o teto é o tamanho da lista.
      .limit(userIds.length);
    const profileMap = new Map((profiles || []).map((pr) => [pr.id, pr]));
    setTimeline(
      events.map((e) => ({
        ...e,
        action_by_user: e.action_by
          ? {
              full_name: profileMap.get(e.action_by)?.full_name ?? null,
              avatar_url: profileMap.get(e.action_by)?.avatar_url ?? null,
            }
          : undefined,
      })),
    );
    setLoadingTimeline(false);
  }, [deliveryId]);

  useEffect(() => {
    if (!ativo || !deliveryId) return;
    const timer = setTimeout(() => void recarregarTimeline(), 0);
    return () => clearTimeout(timer);
  }, [ativo, deliveryId, recarregarTimeline]);

  const salvarLinkRastreio = useCallback(
    async (valor: string | null): Promise<string | null> => {
      if (!deliveryId) return "Entrega não informada";
      const { error, count } = await supabase
        .from("entregas")
        .update(
          {
            link_rastreamento: valor,
            updated_at: new Date().toISOString(),
          },
          { count: "exact" },
        )
        .eq("id", deliveryId);
      return erroDeEscrita(error, count, "Salvar o link de rastreio");
    },
    [deliveryId],
  );

  const salvarTags = useCallback(
    async (tags: string[]): Promise<string | null> => {
      if (!deliveryId) return "Entrega não informada";
      const { error, count } = await supabase
        .from("entregas")
        .update(
          { tags, updated_at: new Date().toISOString() },
          { count: "exact" },
        )
        .eq("id", deliveryId);
      return erroDeEscrita(error, count, "Salvar a etiqueta");
    },
    [deliveryId],
  );

  const atualizarStatus = useCallback(
    async (
      statusAtual: string,
      novoStatus: EntregaStatus,
      actionBy?: string,
    ): Promise<string | null> => {
      if (!deliveryId) return "Entrega não informada";
      const updates: {
        status: EntregaStatus;
        updated_at: string;
        data_despacho?: string;
      } = {
        status: novoStatus,
        updated_at: new Date().toISOString(),
      };
      if (novoStatus === "despachado") {
        updates.data_despacho = new Date().toISOString();
      }

      const { error, count } = await supabase
        .from("entregas")
        .update(updates, { count: "exact" })
        .eq("id", deliveryId);
      const falha = erroDeEscrita(error, count, "Atualizar o status");
      if (falha) return falha;

      await supabase.from("kanban_history").insert({
        delivery_id: deliveryId,
        from_status: statusAtual,
        to_status: novoStatus,
        action_by: actionBy,
        notes: `Transição via modal: ${statusAtual} -> ${novoStatus}`,
      });
      return null;
    },
    [deliveryId],
  );

  return {
    timeline,
    loadingTimeline,
    recarregarTimeline,
    salvarLinkRastreio,
    salvarTags,
    atualizarStatus,
  };
}
