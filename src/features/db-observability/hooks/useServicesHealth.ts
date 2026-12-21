import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { interpretarHealth, type SaudeServicos } from "../services-health";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/**
 * Chama a edge function `health`. Ela responde 503 com o MESMO corpo quando
 * algum serviço está fora, e o supabase-js transforma isso em erro guardando a
 * resposta em `context`: sem ler esse corpo, justamente o caso que interessa
 * (algo caiu) chegaria na tela como "erro desconhecido".
 */
async function lerSaude(): Promise<SaudeServicos> {
  const { data, error } = await supabase.functions.invoke("health", {
    method: "GET",
  });
  if (!error) return interpretarHealth(data);

  const contexto = (error as { context?: unknown }).context;
  if (contexto instanceof Response) {
    try {
      return interpretarHealth(await contexto.clone().json());
    } catch {
      // Corpo não-JSON: cai no erro abaixo.
    }
  }
  throw error as Error;
}

export function useServicesHealth() {
  return useQuery({
    queryKey: ["db-observability", "services-health"],
    queryFn: lerSaude,
    staleTime: QUERY_STALE_TIME.DYNAMIC,
    retry: false,
  });
}
