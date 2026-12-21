import { useAuth } from "@/hooks/auth/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

/**
 * Etapas 071 e 091 do plano Braspress — "painel mostra última sincronização" e
 * "alerta se o cron falhar 2 vezes seguidas".
 *
 * A fonte é `carrier_api_calls`, que a própria `braspress-sync` alimenta a cada
 * consulta (`registrarChamadaDeTransportadora`). Não há tabela de "execução do
 * cron": o sinal honesto é a última chamada à transportadora e o resultado das
 * últimas tentativas.
 *
 * Importante: **sem nenhuma chamada registrada o estado é "nunca rodou"**, não
 * "tudo certo" — era exatamente esse o caso antes do cron da etapa 071 existir.
 */
export interface SaudeDoSync {
  /** Instante da última consulta à transportadora; `null` se nunca rodou. */
  ultimaEm: string | null;
  /** `true` quando a última chamada registrada deu certo. */
  ultimaOk: boolean | null;
  /** Falhas seguidas a partir da mais recente. */
  falhasSeguidas: number;
  /** Etapa 091: 2 falhas seguidas já é alerta. */
  emAlerta: boolean;
  /** Nenhuma chamada registrada — o sync nunca rodou. */
  nuncaRodou: boolean;
}

interface LinhaDeChamada {
  ok: boolean;
  created_at: string;
  error_code: string | null;
}

export function useSaudeDoSync(carrier = "braspress", operation = "track") {
  const { user } = useAuth();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["saude-do-sync", carrier, operation],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("carrier_api_calls")
        .select("ok, created_at, error_code")
        .eq("carrier", carrier)
        .eq("operation", operation)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data as LinhaDeChamada[];
    },
    enabled: !!user?.id,
    // A cadência do cron é de 30 min; reler a cada minuto não traria novidade.
    staleTime: QUERY_STALE_TIME.LOGS,
  });

  const saude: SaudeDoSync = useMemo(() => {
    const linhas = data ?? [];
    if (linhas.length === 0) {
      return {
        ultimaEm: null,
        ultimaOk: null,
        falhasSeguidas: 0,
        emAlerta: false,
        nuncaRodou: true,
      };
    }
    let falhasSeguidas = 0;
    for (const linha of linhas) {
      if (linha.ok) break;
      falhasSeguidas += 1;
    }
    return {
      ultimaEm: linhas[0].created_at,
      ultimaOk: linhas[0].ok,
      falhasSeguidas,
      emAlerta: falhasSeguidas >= 2,
      nuncaRodou: false,
    };
  }, [data]);

  return { saude, isLoading, refetch };
}
