/**
 * Etapa 199: escuta do usuario dentro do app. Qualquer pessoa pode dizer "algo
 * confuso nesta tela" sem abrir ticket; a rota, o titulo da tela e o comentario
 * entram no mesmo canal de telemetria da navegacao, com data.
 */
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { enviarTelemetria } from "@/lib/telemetria";
import { CATEGORIA_NAVEGACAO } from "@/lib/telemetriaNavegacao";
import { useQuery } from "@tanstack/react-query";

export const TIPO_CONFUSO = "confuso";
const LIMITE_COMENTARIOS = 20;

export interface ComentarioConfuso {
  id: string;
  criadoEm: string;
  rota: string;
  rotulo: string;
  comentario: string;
  usuario: string | null;
}

export function registrarConfusao(
  rota: string,
  rotulo: string,
  comentario: string,
  userId?: string,
): Promise<void> {
  return enviarTelemetria(
    {
      severity: "info",
      category: CATEGORIA_NAVEGACAO,
      message: TIPO_CONFUSO,
      url: rota,
      metadata: { tipo: TIPO_CONFUSO, rota, rotulo, comentario },
    },
    userId,
  );
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

export function paraComentario(linha: {
  id: string;
  created_at: string | null;
  metadata: unknown;
  user_id: string | null;
}): ComentarioConfuso {
  const metadata = linha.metadata && typeof linha.metadata === "object"
    ? (linha.metadata as Record<string, unknown>)
    : {};
  return {
    id: linha.id,
    criadoEm: linha.created_at ?? "",
    rota: texto(metadata.rota),
    rotulo: texto(metadata.rotulo),
    comentario: texto(metadata.comentario),
    usuario: linha.user_id,
  };
}

async function carregarComentarios(): Promise<ComentarioConfuso[]> {
  const resposta = await supabase
    .from("telemetry_logs")
    .select("id, created_at, metadata, user_id")
    .eq("category", CATEGORIA_NAVEGACAO)
    .eq("message", TIPO_CONFUSO)
    .order("created_at", { ascending: false })
    .limit(LIMITE_COMENTARIOS);

  if (resposta.error) throw new Error(resposta.error.message);
  return (resposta.data ?? []).map(paraComentario);
}

export function useComentariosConfusao() {
  const consulta = useQuery({
    queryKey: ["telemetria-navegacao-confuso"],
    queryFn: carregarComentarios,
    staleTime: QUERY_STALE_TIME.DASHBOARD,
  });

  return {
    comentarios: consulta.data ?? [],
    carregando: consulta.isLoading,
    recarregar: consulta.refetch,
  };
}
