import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { assertGravou } from "@/lib/conflitoVersao";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/** Indicadores do Dashboard Executivo que aceitam meta da empresa. */
export const INDICADORES_META = [
  { id: "otif", rotulo: "OTIF mínimo (%)", padrao: 95, maximo: 100 },
  {
    id: "incidentes",
    rotulo: "Incidentes máximos (%)",
    padrao: 1,
    maximo: 100,
  },
  {
    id: "divergencia",
    rotulo: "Divergência máxima nas coletas (%)",
    padrao: 5,
    maximo: 100,
  },
  {
    id: "tempo_coleta",
    rotulo: "Tempo máximo de coleta (horas)",
    padrao: 48,
    maximo: 8760,
  },
  {
    id: "ocorrencias_resolvidas",
    rotulo: "Ocorrências resolvidas, mínimo (%)",
    padrao: 90,
    maximo: 100,
  },
] as const;

export type IndicadorMeta = (typeof INDICADORES_META)[number]["id"];
export type Metas = Record<IndicadorMeta, number>;

export const METAS_PADRAO = Object.fromEntries(
  INDICADORES_META.map((i) => [i.id, i.padrao]),
) as Metas;

const QUERY_KEY = ["metas-empresa"] as const;

// `metas_empresa` entra nos tipos gerados quando o types-sync rodar, depois da
// migration aplicada; ate la o acesso vai sem tipo.
const tabelaMetas = () =>
  (supabase as unknown as SupabaseClient).from("metas_empresa");

/** A migration `20261227160300_metas_empresa.sql` ainda nao foi aplicada no banco. */
function tabelaAusente(erro: { code?: string }): boolean {
  return erro.code === "PGRST205" || erro.code === "42P01";
}

/**
 * Metas da empresa: todo autenticado le, so admin grava (RLS). Indicador sem meta
 * cadastrada (ou tabela ainda ausente) usa o padrao do sistema.
 */
export function useMetasEmpresa() {
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const recarregar = () =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEY });

  const consulta = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const { data, error } = await tabelaMetas()
        .select("indicador, valor")
        .is("deleted_at", null)
        .order("indicador")
        .limit(INDICADORES_META.length);
      if (error) {
        // `null` = recurso indisponivel: a tela avisa, sem o aviso global de falha.
        if (tabelaAusente(error)) return null;
        throw error;
      }
      return data ?? [];
    },
    enabled: !!user?.id,
    staleTime: QUERY_STALE_TIME.USER,
  });

  const cadastradas: Partial<Metas> = {};
  for (const linha of consulta.data ?? []) {
    if (linha.indicador in METAS_PADRAO) {
      cadastradas[linha.indicador as IndicadorMeta] = Number(linha.valor);
    }
  }

  const salvar = useMutation({
    mutationFn: async (novas: Partial<Metas>) => {
      const { error } = await tabelaMetas().upsert(
        Object.entries(novas).map(([indicador, valor]) => ({
          indicador,
          valor,
          // Gravar de novo uma meta removida reativa a linha.
          deleted_at: null,
        })),
        { onConflict: "indicador" },
      );
      if (error) throw error;
    },
    onSuccess: recarregar,
    // A mensagem aparece no dialogo (`salvar.error`); reler mostra o que ficou no banco.
    onError: recarregar,
  });

  const remover = useMutation({
    mutationFn: async (indicador: IndicadorMeta) => {
      const { error, count } = await tabelaMetas()
        .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
        .eq("indicador", indicador)
        .is("deleted_at", null);
      if (error) throw error;
      assertGravou(count, "Remover a meta");
    },
    onSuccess: recarregar,
    // Ex.: outro admin ja removeu: reler tira da tela a meta que nao existe mais.
    onError: recarregar,
  });

  return {
    metas: { ...METAS_PADRAO, ...cadastradas } as Metas,
    cadastradas,
    podeEditar: isAdmin,
    indisponivel: consulta.data === null,
    vazio: consulta.data?.length === 0,
    isLoading: consulta.isLoading,
    // So quando nao ha dado nenhum: se a releitura falha, as metas ja carregadas seguem valendo.
    isError: consulta.isLoadingError,
    recarregar: consulta.refetch,
    salvar,
    remover,
  };
}
