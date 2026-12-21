import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { subDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  avaliarFreteSobreNf,
  CHAVE_LIMITES_FRETE_SOBRE_NF,
  LIMITES_PADRAO_FRETE_SOBRE_NF,
  type SeveridadeFreteSobreNf,
  type TipoFrete,
} from "@/lib/freteSobreNf";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

export interface AlertaFreteNf {
  entrega_id: string;
  numero_entrega: string;
  cliente_nome: string;
  created_at: string;
  valor_frete: number;
  valor_nf: number;
  tipo_frete: string | null;
  percentual: number;
  limite: number;
  severidade: SeveridadeFreteSobreNf;
}

type Limites = Record<TipoFrete, number>;

const lerLimites = (): Limites => {
  try {
    const bruto = localStorage.getItem(CHAVE_LIMITES_FRETE_SOBRE_NF);
    if (!bruto) return LIMITES_PADRAO_FRETE_SOBRE_NF;
    const parsed = JSON.parse(bruto) as Partial<Limites>;
    return {
      cif: Number(parsed.cif ?? LIMITES_PADRAO_FRETE_SOBRE_NF.cif),
      fob: Number(parsed.fob ?? LIMITES_PADRAO_FRETE_SOBRE_NF.fob),
      cortesia: Number(
        parsed.cortesia ?? LIMITES_PADRAO_FRETE_SOBRE_NF.cortesia,
      ),
    };
  } catch {
    return LIMITES_PADRAO_FRETE_SOBRE_NF;
  }
};

/**
 * Etapa 100: lista as entregas cujo frete passou do limite (% da NF) e
 * permite ajustar o limite por tipo de frete. Os limites ficam no navegador
 * do usuario (sem DDL) e valem para a tela inteira.
 */
export const useFreteSobreNf = () => {
  const { user } = useAuth();
  const [limites, setLimitesState] = useState<Limites>(lerLimites);

  const setLimites = useCallback((novos: Limites) => {
    setLimitesState(novos);
    try {
      localStorage.setItem(
        CHAVE_LIMITES_FRETE_SOBRE_NF,
        JSON.stringify(novos),
      );
    } catch {
      // navegador sem storage: vale so para a sessao
    }
  }, []);

  const {
    data: entregas,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["frete-sobre-nf", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entregas")
        .select(
          `
          id,
          numero_entrega,
          created_at,
          valor_frete,
          valor_nf,
          tipo_frete,
          cliente:clientes(id, razao_social)
        `,
        )
        .is("deleted_at", null)
        .gte("created_at", subDays(new Date(), 180).toISOString())
        .not("valor_frete", "is", null)
        .not("valor_nf", "is", null)
        .limit(1000);
      if (error) throw error;
      return data;
    },
    staleTime: QUERY_STALE_TIME.STATIC,
    enabled: !!user?.id,
  });

  const alertas: AlertaFreteNf[] = useMemo(() => {
    if (!entregas?.length) return [];
    const lista: AlertaFreteNf[] = [];
    entregas.forEach((e) => {
      const avaliacao = avaliarFreteSobreNf(
        {
          valor_frete: e.valor_frete,
          valor_nf: e.valor_nf,
          tipo_frete: e.tipo_frete,
        },
        limites,
      );
      if (!avaliacao?.excedido) return;
      lista.push({
        entrega_id: e.id,
        numero_entrega: e.numero_entrega,
        created_at: e.created_at,
        cliente_nome: e.cliente?.razao_social ?? "Sem cliente",
        valor_frete: Number(e.valor_frete ?? 0),
        valor_nf: Number(e.valor_nf ?? 0),
        tipo_frete: e.tipo_frete,
        percentual: avaliacao.percentual,
        limite: avaliacao.limite,
        severidade: avaliacao.severidade,
      });
    });
    return lista.sort((a, b) => b.percentual - a.percentual);
  }, [entregas, limites]);

  return { alertas, limites, setLimites, isLoading, isError };
};
