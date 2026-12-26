import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/**
 * Etapa 123: versao por parceiro e recusas de contrato por campo.
 *
 * A migration `20261223200000_webhook_contrato_versoes.sql` cria
 * `webhook_contract_violations` (uma linha por campo recusado, com a versao em que
 * o parceiro estava) e `freight_webhooks.contract_version`. Sem esta tela nao ha
 * como saber quem ainda manda v1, que e a informacao que libera a descontinuacao
 * da etapa 124.
 */
export interface RecusaDeContrato {
  id: number;
  parceiro: string;
  versao: string;
  codigo: string;
  campo: string | null;
  mensagem: string | null;
  criadoEm: string;
}

export interface VersaoDoParceiro {
  parceiro: string;
  versoes: Record<string, number>;
  /** Versao mais recente vista para o parceiro. */
  ultima: string | null;
  ultimaEm: string | null;
  /** Recusas de contrato no periodo, agrupadas por campo. */
  camposRecusados: { campo: string; total: number }[];
}

const DIAS = 30;

interface LinhaWebhook {
  transportadora_id: string | null;
  contract_version: string | null;
  created_at: string;
}

interface LinhaRecusa {
  id: number;
  parceiro: string;
  versao: string;
  codigo: string;
  campo: string | null;
  mensagem: string | null;
  criado_em: string;
}

/** Agrupa as entregas e recusas em uma linha por parceiro. Função pura: testável sem rede. */
export function resumirVersoes(
  entregas: LinhaWebhook[],
  recusas: LinhaRecusa[],
): VersaoDoParceiro[] {
  const porParceiro = new Map<string, VersaoDoParceiro>();
  const obter = (parceiro: string): VersaoDoParceiro => {
    let atual = porParceiro.get(parceiro);
    if (!atual) {
      atual = {
        parceiro,
        versoes: {},
        ultima: null,
        ultimaEm: null,
        camposRecusados: [],
      };
      porParceiro.set(parceiro, atual);
    }
    return atual;
  };

  for (const entrega of entregas) {
    const parceiro = entrega.transportadora_id?.trim();
    if (!parceiro) continue;
    const alvo = obter(parceiro);
    const versao = entrega.contract_version ?? "v1";
    alvo.versoes[versao] = (alvo.versoes[versao] ?? 0) + 1;
    if (!alvo.ultimaEm || entrega.created_at > alvo.ultimaEm) {
      alvo.ultimaEm = entrega.created_at;
      alvo.ultima = versao;
    }
  }

  const campos = new Map<string, Map<string, number>>();
  for (const recusa of recusas) {
    const alvo = obter(recusa.parceiro);
    const porCampo = campos.get(alvo.parceiro) ?? new Map<string, number>();
    const campo = recusa.campo ?? recusa.codigo;
    porCampo.set(campo, (porCampo.get(campo) ?? 0) + 1);
    campos.set(alvo.parceiro, porCampo);
  }
  for (const [parceiro, porCampo] of campos) {
    obter(parceiro).camposRecusados = [...porCampo.entries()]
      .map(([campo, total]) => ({ campo, total }))
      .sort((a, b) => b.total - a.total);
  }

  return [...porParceiro.values()].sort((a, b) =>
    a.parceiro.localeCompare(b.parceiro),
  );
}

export function useVersoesDeContrato() {
  return useQuery({
    queryKey: ["webhook-versao-contrato", DIAS],
    staleTime: QUERY_STALE_TIME.DASHBOARD,
    queryFn: async (): Promise<VersaoDoParceiro[]> => {
      const desde = new Date(Date.now() - DIAS * 86_400_000).toISOString();
      const [entregas, recusas] = await Promise.all([
        supabase
          .from("freight_webhooks")
          .select("transportadora_id, contract_version, created_at")
          .gte("created_at", desde)
          .order("created_at", { ascending: false })
          .limit(2000),
        supabase
          .from("webhook_contract_violations")
          .select("id, parceiro, versao, codigo, campo, mensagem, criado_em")
          .gte("criado_em", desde)
          .order("criado_em", { ascending: false })
          .limit(500),
      ]);
      if (entregas.error) throw entregas.error;
      if (recusas.error) throw recusas.error;
      return resumirVersoes(
        (entregas.data ?? []) as LinhaWebhook[],
        (recusas.data ?? []) as LinhaRecusa[],
      );
    },
  });
}

/** Nomes dos parceiros que ainda entregam em v1 — a pergunta da etapa 124. */
export function aindaUsaV1(linhas: VersaoDoParceiro[]): string[] {
  return linhas
    .filter((l) => (l.versoes.v1 ?? 0) > 0)
    .map((l) => l.parceiro);
}
