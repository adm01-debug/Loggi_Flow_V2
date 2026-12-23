import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  desempenhoGeral,
  desempenhoPorMes,
  desempenhoPorTransportadora,
  desempenhoPorUf,
  type EntregaParaPrazo,
} from "@/lib/desempenhoPrazo";

/**
 * Etapa 092 do plano Braspress — % no prazo por UF, mês e transportadora.
 *
 * A regra de quem entra na conta mora em `src/lib/desempenhoPrazo.ts`, com
 * teste próprio; aqui só buscamos as entregas fechadas e passamos adiante.
 *
 * A consulta pede **apenas entregas com previsão e com data efetiva**: é o
 * universo que a nota pode julgar, e filtrar no banco evita trazer meses de
 * entrega em trânsito para descartar no cliente.
 */
export function useDesempenhoPrazo(limite = 1000) {
  const { user } = useAuth();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["desempenho-prazo", limite],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entregas")
        .select(
          "id, previsao_entrega, data_entrega_efetiva, transportadora:transportadoras(nome_fantasia), cliente:clientes(estado)",
        )
        .is("deleted_at", null)
        .not("previsao_entrega", "is", null)
        .not("data_entrega_efetiva", "is", null)
        .order("data_entrega_efetiva", { ascending: false })
        .limit(limite);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  const entregas: EntregaParaPrazo[] = useMemo(() => {
    interface Linha {
      previsao_entrega: string | null;
      data_entrega_efetiva: string | null;
      transportadora?: { nome_fantasia?: string | null } | null;
      cliente?: { estado?: string | null } | null;
    }
    // O embed do PostgREST volta objeto ou array conforme a relação.
    const um = <T>(valor: T | T[] | null | undefined): T | null =>
      Array.isArray(valor) ? (valor[0] ?? null) : (valor ?? null);

    return ((data as Linha[] | undefined) ?? []).map((linha) => ({
      uf: um(linha.cliente)?.estado ?? null,
      previsao: linha.previsao_entrega,
      entregueEm: linha.data_entrega_efetiva,
      transportadora: um(linha.transportadora)?.nome_fantasia ?? null,
    }));
  }, [data]);

  return {
    geral: useMemo(() => desempenhoGeral(entregas), [entregas]),
    porUf: useMemo(() => desempenhoPorUf(entregas), [entregas]),
    porMes: useMemo(() => desempenhoPorMes(entregas), [entregas]),
    porTransportadora: useMemo(
      () => desempenhoPorTransportadora(entregas),
      [entregas],
    ),
    isLoading,
    isError,
    refetch,
  };
}
