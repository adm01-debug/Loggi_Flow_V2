import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { textoDeFalha } from "@/lib/mensagensErro";
import type { Json } from "@/integrations/supabase/types";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/**
 * Parâmetros de negócio guardados em `business_rules_config`.
 *
 * Medido em 2026-12-17: a tabela não tinha nenhum leitor em `src/` nem em
 * `supabase/functions/`. Ela nasceu com `SLA_PENDING_HOURS`,
 * `OTIF_THRESHOLD_PERCENT`, `FREIGHT_AUDIT_TOLERANCE` e
 * `bitrix_spa_ocorrencias_id`; o leitor antigo era `IntegracaoBitrix.tsx` com a
 * edge `bitrix24-integration`, e os dois saíram do repo. Resultado: valores que
 * são decisão do dono ficaram só no banco, sem tela para ver nem mudar.
 *
 * A RLS da tabela já separa os dois níveis (medido em
 * `docs/contexto/supabase/policies.md:58-59`): `SELECT` para qualquer
 * autenticado, `ALL` só para quem tem papel `admin`. Toda escrita aqui passa
 * pelo `audit_log_trigger`, que registra a `key` alterada.
 */

export interface ParametroDeNegocio {
  key: string;
  /** Valor em jsonb — pode ser string, número, objeto ou lista. */
  value: Json;
  descricao: string | null;
  atualizadoEm: string;
  atualizadoPor: string | null;
}

export function useParametrosDeNegocio() {
  return useQuery({
    queryKey: ["parametros-de-negocio"],
    queryFn: async (): Promise<ParametroDeNegocio[]> => {
      const { data, error } = await supabase
        .from("business_rules_config")
        .select("key, value, description, updated_at, updated_by")
        .order("key", { ascending: true })
        .limit(1000);
      if (error) throw error;
      return (data ?? []).map((l) => ({
        key: l.key,
        value: l.value,
        descricao: l.description,
        atualizadoEm: l.updated_at,
        atualizadoPor: l.updated_by,
      }));
    },
    staleTime: QUERY_STALE_TIME.DASHBOARD,
  });
}

/**
 * Lê o texto digitado como jsonb.
 * `24` vira número, `"24"` vira string, `{"a":1}` vira objeto. Texto solto sem
 * aspas é recusado: na tabela o valor é `jsonb`, então `24` e `"24"` são coisas
 * diferentes e a tela não pode escolher por quem está editando.
 */
export function lerValorJson(
  texto: string,
): { ok: true; valor: Json } | { ok: false; erro: string } {
  const limpo = texto.trim();
  if (limpo === "") return { ok: false, erro: "O valor não pode ficar vazio." };
  try {
    return { ok: true, valor: JSON.parse(limpo) as Json };
  } catch {
    return {
      ok: false,
      erro: 'Valor não é JSON válido. Texto precisa de aspas: "24", não 24 solto.',
    };
  }
}

/** Como o valor aparece no campo de edição. */
export function escreverValorJson(valor: Json): string {
  return JSON.stringify(valor, null, 2);
}

export interface EdicaoDeParametro {
  key: string;
  value: Json;
  descricao: string | null;
}

/** Grava a alteração do parâmetro; `updated_by` é o usuário da sessão. */
export function useSalvarParametroDeNegocio() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (edicao: EdicaoDeParametro): Promise<void> => {
      const { data: sessao } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("business_rules_config")
        .update({
          value: edicao.value,
          description: edicao.descricao,
          updated_at: new Date().toISOString(),
          updated_by: sessao.user?.id ?? null,
        })
        .eq("key", edicao.key);
      if (error) throw error;
    },
    onSuccess: (_nada, edicao) => {
      queryClient.invalidateQueries({ queryKey: ["parametros-de-negocio"] });
      toast.success(`Parâmetro ${edicao.key} atualizado`);
    },
    onError: (e: Error, edicao) =>
      toast.error(textoDeFalha(`salvar o parâmetro ${edicao.key}`, e)),
  });
}
