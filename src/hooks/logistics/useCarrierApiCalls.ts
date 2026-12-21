// Etapa 032/035 do PLANO_TRANSPORTADORAS_200_ETAPAS: ultima chamada e ultimas
// falhas por transportadora, lidas de `carrier_api_calls`.
//
// A tabela tem RLS de admin: quem nao e admin recebe lista vazia (sem erro) e a
// tela simplesmente nao mostra o bloco. Enquanto a migration da etapa 032 nao
// estiver aplicada, a consulta falha com "relation does not exist" e o hook
// devolve `null` ? pior caso, a tela volta a ser o que era antes desta etapa.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

const CAMPOS = "carrier, operation, ok, error_code, error_message, created_at";

/** Volume de um dia de uso normal; nao e paginacao, e amostra para o card. */
const LIMITE = 400;

export const JANELA_DE_FALHAS_MS = 24 * 60 * 60 * 1000;

export interface ChamadaRegistrada {
  carrier: string;
  operation: string;
  ok: boolean;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
}

export interface ResumoDeChamadas {
  ultimaEm: string | null;
  total24h: number;
  falhas24h: number;
  ultimaFalha: {
    operation: string;
    errorCode: string | null;
    errorMessage: string | null;
    createdAt: string;
  } | null;
}

/**
 * Agrupa as chamadas recebidas (ja em ordem decrescente de `created_at`) por
 * transportadora. Funcao pura: o teste cobre a janela de 24h e a ultima falha.
 */
export function resumirPorTransportadora(
  chamadas: readonly ChamadaRegistrada[],
  agora: number = Date.now(),
): Record<string, ResumoDeChamadas> {
  const resumo: Record<string, ResumoDeChamadas> = {};
  const limite = agora - JANELA_DE_FALHAS_MS;
  for (const chamada of chamadas) {
    if (!chamada?.carrier) continue;
    const atual = resumo[chamada.carrier] ?? {
      ultimaEm: null,
      total24h: 0,
      falhas24h: 0,
      ultimaFalha: null,
    };
    if (!atual.ultimaEm) atual.ultimaEm = chamada.created_at;
    const quando = Date.parse(chamada.created_at);
    if (Number.isFinite(quando) && quando >= limite) {
      atual.total24h += 1;
      if (!chamada.ok) {
        atual.falhas24h += 1;
        if (!atual.ultimaFalha) {
          atual.ultimaFalha = {
            operation: chamada.operation,
            errorCode: chamada.error_code,
            errorMessage: chamada.error_message,
            createdAt: chamada.created_at,
          };
        }
      }
    }
    resumo[chamada.carrier] = atual;
  }
  return resumo;
}

async function carregarChamadas(): Promise<Record<string, ResumoDeChamadas> | null> {
  const { data, error } = await supabase
    .from("carrier_api_calls" as never)
    .select(CAMPOS)
    .order("created_at", { ascending: false })
    .limit(LIMITE);
  if (error) return null;
  return resumirPorTransportadora((data ?? []) as unknown as ChamadaRegistrada[]);
}

export function useCarrierApiCalls() {
  return useQuery({
    queryKey: ["carrier_api_calls", "resumo"],
    queryFn: carregarChamadas,
    staleTime: QUERY_STALE_TIME.LOGS,
    retry: false,
  });
}