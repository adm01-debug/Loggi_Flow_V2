import { useQuery } from "@tanstack/react-query";
import { invokeEdge } from "@/lib/edgeClient";
import { interpretarHealth, type SaudeServicos } from "../services-health";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/**
 * Chama a edge function `health`. Ela responde 503 com o MESMO corpo quando
 * algum serviço está fora, e o supabase-js transforma isso em erro guardando a
 * resposta em `context`: sem ler esse corpo, justamente o caso que interessa
 * (algo caiu) chegaria na tela como "erro desconhecido".
 */
async function lerSaude(): Promise<SaudeServicos> {
  try {
    const data = await invokeEdge("health", undefined, { method: "GET" });
    return interpretarHealth(data);
  } catch (error) {
    const contexto = (error as { context?: unknown }).context;
    if (contexto instanceof Response) {
      try {
        return interpretarHealth(await contexto.clone().json());
      } catch {
        // Corpo não-JSON: cai no erro abaixo.
      }
    }
    throw error;
  }
}

export function useServicesHealth() {
  return useQuery({
    queryKey: ["db-observability", "services-health"],
    queryFn: lerSaude,
    staleTime: QUERY_STALE_TIME.DYNAMIC,
    retry: false,
  });
}
