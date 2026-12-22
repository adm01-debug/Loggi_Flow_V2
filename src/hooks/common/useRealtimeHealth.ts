import { useCallback, useEffect, useState } from "react";
import { invokeEdge } from "@/lib/edgeClient";
import { supabase } from "@/integrations/supabase/client";

/**
 * Etapa 132 do plano de contratos: o canal de saude e a chamada ao
 * `nexus-auto-healing` que moravam em `RealtimeStatus.tsx` passam a viver
 * aqui. O componente so desenha o indicador e avisa o resultado.
 */
export function useRealtimeHealth() {
  const [status, setStatus] = useState<string>("JOINING");
  const [latency, setLatency] = useState<number | null>(null);

  useEffect(() => {
    const start = Date.now();
    const channel = supabase.channel("system-health-check");

    channel.subscribe((status) => {
      setStatus(status);
      if (status === "SUBSCRIBED") {
        setLatency(Date.now() - start);
      }
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return { status, latency };
}

export function useNexusAutoHealing() {
  const executar = useCallback(async () => {
const data = await invokeEdge("nexus-auto-healing");;
    if (error) throw error;
    return data as { message?: string } | null;
  }, []);

  return { executar };
}
