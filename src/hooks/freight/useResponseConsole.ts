import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface RawResponse {
  id: string;
  source: "whatsapp" | "email";
  carrier_id: string;
  carrier_name: string;
  raw_text: string;
  processed: boolean;
  extracted_data?: { price?: number | null; days?: number | null };
  created_at: string;
}

/**
 * Etapa 132 do plano de contratos: a leitura de `cotacoes_multicanal`, o
 * canal realtime e a normalizacao por IA que moravam em `ResponseConsole.tsx`
 * passam a viver aqui. Componente so desenha.
 */
export function useResponseConsole() {
  const [responses, setResponses] = useState<RawResponse[]>([]);

  const fetchIncoming = useCallback(async () => {
    // For demo/sim, we look at quotes that were responded to but might have raw logs
    const { data } = await supabase
      .from("cotacoes_multicanal")
      .select("*, transportadora:transportadoras(nome_fantasia)")
      .order("created_at", { ascending: false })
      .limit(10);

    if (data) {
      const formatted = data.map((c) => ({
        id: c.id,
        source: c.canal as RawResponse["source"],
        carrier_id: c.transportadora_id,
        carrier_name: c.transportadora?.nome_fantasia || "N/A",
        raw_text: c.observacoes || "Sem texto original",
        processed: c.status === "respondido",
        extracted_data: { price: c.valor_cotado, days: c.prazo_dias },
        created_at: c.created_at,
      }));
      setResponses(formatted);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchIncoming();
    }, 0);
    const channel = supabase
      .channel("raw_responses")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "cotacoes_multicanal" },
        () => {
          fetchIncoming();
        },
      )
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [fetchIncoming]);

  const normalizar = useCallback(
    async (res: RawResponse) => {
      const { error } = await supabase.functions.invoke(
        "normalize-freight-response",
        {
          body: {
            text: res.raw_text,
            transportadora_id: res.carrier_id,
            cotacao_id: res.id,
          },
        },
      );
      if (error) throw error;
      await fetchIncoming();
    },
    [fetchIncoming],
  );

  return { responses, normalizar };
}
