import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Etapa 132 do plano de contratos: a chamada ao protocolo remoto que morava
 * em `LogisticsMapWidget.tsx` passa a viver aqui.
 */
export function useExecuteProtocol() {
  const executarProtocolo = useCallback(
    async (vehicleId: string, protocolName: string) => {
      const { error } = await supabase.functions.invoke("execute-protocol", {
        body: {
          vehicle_id: vehicleId,
          protocol_name: protocolName,
        },
      });
      return error ?? null;
    },
    [],
  );

  return { executarProtocolo };
}
