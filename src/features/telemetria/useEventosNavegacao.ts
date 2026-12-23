/**
 * Etapa 196: carrega os eventos de navegacao das duas ultimas semanas em uma
 * consulta so. Quatorze dias bastam para o painel comparar a semana atual com
 * a anterior sem multiplicar idas ao banco.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { EventoNavegacaoBruto, TipoDispositivo } from "./calcularIndicadores";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

export const DIAS_JANELA = 14;
const LIMITE_EVENTOS = 5000;
const SUFIXO_CELULAR = "Mobi";
const INTERVALO_ATUALIZACAO_MS = 120_000;

function dispositivoDe(deviceInfo: unknown): TipoDispositivo {
  if (deviceInfo && typeof deviceInfo === "object") {
    const campos = deviceInfo as Record<string, unknown>;
    if (campos.tipo === "celular" || campos.tipo === "computador") return campos.tipo;
    const agente = typeof campos.userAgent === "string" ? campos.userAgent : "";
    if (agente.indexOf(SUFIXO_CELULAR) !== -1) return "celular";
  }
  return "computador";
}

function metadataDe(valor: unknown): Record<string, unknown> {
  return valor && typeof valor === "object" ? (valor as Record<string, unknown>) : {};
}

async function carregarEventos(): Promise<EventoNavegacaoBruto[]> {
  const desde = new Date(Date.now() - DIAS_JANELA * 24 * 60 * 60 * 1000).toISOString();
  const resposta = await supabase
    .from("telemetry_logs")
    .select("created_at, message, metadata, user_id, device_info")
    .eq("category", "navegacao")
    .gte("created_at", desde)
    .order("created_at", { ascending: false })
    .limit(LIMITE_EVENTOS);

  if (resposta.error) throw new Error(resposta.error.message);

  return (resposta.data ?? []).map((linha) => ({
    criadoEm: linha.created_at ?? "",
    tipo: linha.message ?? "",
    dispositivo: dispositivoDe(linha.device_info),
    usuario: linha.user_id ?? null,
    metadata: metadataDe(linha.metadata),
  }));
}

export function useEventosNavegacao() {
  const consulta = useQuery({
    queryKey: ["telemetria-navegacao", DIAS_JANELA],
    queryFn: carregarEventos,
    staleTime: QUERY_STALE_TIME.DASHBOARD,
    refetchInterval: INTERVALO_ATUALIZACAO_MS,
    refetchIntervalInBackground: false,
  });

  return {
    eventos: consulta.data ?? [],
    carregando: consulta.isLoading,
    erro: consulta.error ? consulta.error.message : null,
    atualizadoEm: consulta.dataUpdatedAt ? new Date(consulta.dataUpdatedAt) : null,
    recarregar: consulta.refetch,
  };
}
