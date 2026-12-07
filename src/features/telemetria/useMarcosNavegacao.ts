/** Etapa 197: leitura dos marcos (linha de base e etapas entregues). */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIA_NAVEGACAO } from "@/lib/telemetriaNavegacao";
import { paraMarco, type MarcoNavegacao } from "./marcos";

const LIMITE_MARCOS = 50;

async function carregarMarcos(): Promise<MarcoNavegacao[]> {
  const resposta = await supabase
    .from("telemetry_logs")
    .select("id, created_at, metadata")
    .eq("category", CATEGORIA_NAVEGACAO)
    .eq("message", "marco")
    .order("created_at", { ascending: false })
    .limit(LIMITE_MARCOS);

  if (resposta.error) throw new Error(resposta.error.message);
  return (resposta.data ?? []).map(paraMarco);
}

export function useMarcosNavegacao() {
  const consulta = useQuery({
    queryKey: ["telemetria-navegacao-marcos"],
    queryFn: carregarMarcos,
    staleTime: 120_000,
  });

  return {
    marcos: consulta.data ?? [],
    carregando: consulta.isLoading,
    erro: consulta.error ? consulta.error.message : null,
    recarregar: consulta.refetch,
  };
}
