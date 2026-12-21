import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/**
 * Trilha de reagendamento, cancelamento e ocorrência das coletas
 * (`coletas_eventos`, comentário da tabela: "Etapa 018").
 *
 * Medido em 2026-12-17: a tabela não tinha nenhum leitor em `src/` nem em
 * `supabase/functions/`. A aba Timeline da ficha de coleta mostrava só o
 * `audit_logs` da própria linha de `coletas` — reagendamento com motivo e nova
 * janela, que esta tabela guarda em coluna própria (`janela_inicio`,
 * `janela_fim`, `motivo`), não aparecia em lugar nenhum.
 */

export interface EventoDaColeta {
  id: string;
  tipo: string;
  statusAnterior: string | null;
  statusNovo: string | null;
  motivo: string | null;
  janelaInicio: string | null;
  janelaFim: string | null;
  ocorridoEm: string;
  registradoPor: string | null;
}

export function useColetaEventos(coletaId: string | null | undefined) {
  return useQuery({
    queryKey: ["coleta-eventos", coletaId],
    enabled: Boolean(coletaId),
    queryFn: async (): Promise<EventoDaColeta[]> => {
      const { data, error } = await supabase
        .from("coletas_eventos")
        .select(
          "id, tipo, status_anterior, status_novo, motivo, janela_inicio, janela_fim, ocorrido_em, registrado_por",
        )
        .eq("coleta_id", coletaId as string)
        .order("ocorrido_em", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []).map((l) => ({
        id: l.id,
        tipo: l.tipo,
        statusAnterior: l.status_anterior,
        statusNovo: l.status_novo,
        motivo: l.motivo,
        janelaInicio: l.janela_inicio,
        janelaFim: l.janela_fim,
        ocorridoEm: l.ocorrido_em,
        registradoPor: l.registrado_por,
      }));
    },
    staleTime: QUERY_STALE_TIME.DYNAMIC,
  });
}

/** Rótulo em português para o `tipo` gravado pela trilha. */
export function rotuloDoEvento(tipo: string): string {
  const mapa: Record<string, string> = {
    reagendamento: "Reagendada",
    cancelamento: "Cancelada",
    ocorrencia: "Ocorrência",
    criacao: "Criada",
    status: "Mudança de status",
  };
  return mapa[tipo] ?? tipo;
}
