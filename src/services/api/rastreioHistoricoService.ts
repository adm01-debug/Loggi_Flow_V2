import { supabase } from "@/integrations/supabase/client";
import { BaseService } from "@/services/base/BaseService";

/**
 * Etapa 051 — leitura da trilha persistida do rastreio.
 *
 * O `sync-tracking` grava em `eventos_rastreio` (etapa 015) e mantém
 * `envios_transportadora` (etapa 014) atualizado; sem esta leitura a trilha
 * ficaria no banco sem aparecer para ninguém. Busca sempre por NF-e porque é o
 * identificador que o operador tem em mãos na tela de expedição.
 */
export interface EnvioDeRastreio {
  id: string;
  protocolo: string | null;
  status_normalizado: string | null;
  ultimo_evento_em: string | null;
  ultimo_evento_descricao: string | null;
  created_at: string;
}

export interface EventoDaTrilha {
  id: string;
  envio_id: string;
  ocorrido_em: string;
  codigo_original: string;
  fase: string | null;
  descricao: string | null;
  motivo: string | null;
  fonte: string;
}

export interface HistoricoRastreio {
  entregaId: string;
  nfRemessa: string;
  envios: EnvioDeRastreio[];
  eventos: EventoDaTrilha[];
}

export const rastreioHistoricoService = {
  async buscarPorNf(nfRemessa: string): Promise<HistoricoRastreio | null> {
    const nf = nfRemessa.trim();
    if (nf === "") return null;

    const { data: entrega } = await BaseService.call(
      () =>
        supabase
          .from("entregas")
          .select("id, nf_remessa")
          .eq("nf_remessa", nf)
          .maybeSingle(),
      { category: "rastreio", message: "entrega por NF-e" },
    );
    if (!entrega) return null;

    const { data: envios } = await BaseService.call(
      () =>
        supabase
          .from("envios_transportadora")
          .select(
            "id, protocolo, status_normalizado, ultimo_evento_em, ultimo_evento_descricao, created_at",
          )
          .eq("entrega_id", entrega.id)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(200),
      { category: "rastreio", message: "envios da entrega" },
    );

    const lista = (envios ?? []) as EnvioDeRastreio[];
    const ids = lista.map((envio) => envio.id);
    if (ids.length === 0) {
      return { entregaId: entrega.id, nfRemessa: nf, envios: [], eventos: [] };
    }

    const { data: eventos } = await BaseService.call(
      () =>
        supabase
          .from("eventos_rastreio")
          .select(
            "id, envio_id, ocorrido_em, codigo_original, fase, descricao, motivo, fonte",
          )
          .in("envio_id", ids)
          .order("ocorrido_em", { ascending: false })
          .limit(200),
      { category: "rastreio", message: "eventos da trilha" },
    );

    return {
      entregaId: entrega.id,
      nfRemessa: nf,
      envios: lista,
      eventos: (eventos ?? []) as EventoDaTrilha[],
    };
  },
};
