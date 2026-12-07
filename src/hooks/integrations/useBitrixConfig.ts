import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import type { Json } from "@/integrations/supabase/types";
import { lerFieldMapping, type FieldMapping } from "@/lib/bitrixFieldMapping";

export const BITRIX_CONFIG_KEY = ["bitrix-config"] as const;

/**
 * `bitrix_sync_config` e uma linha unica. Se a tela ja duplicou a linha (upsert
 * sem chave), `.maybeSingle()` falha com "multiple rows": pegamos a mais recente
 * em vez de quebrar a tela.
 */
async function buscarConfig() {
  const { data, error } = await supabase
    .from("bitrix_sync_config")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export interface BitrixConfigPatch {
  webhook_url?: string;
  field_mapping?: FieldMapping;
}

/**
 * Grava a configuracao: atualiza a linha existente pelo `id`; so insere se ainda
 * nao ha nenhuma. O antigo `upsert` sem `id` inseria uma linha nova a cada clique.
 */
export async function salvarConfigBitrix(patch: BitrixConfigPatch) {
  const atual = await buscarConfig();
  const valores = {
    ...(patch.webhook_url !== undefined && {
      webhook_url: patch.webhook_url,
      is_active: true,
    }),
    ...(patch.field_mapping !== undefined && {
      field_mapping: patch.field_mapping as Json,
    }),
  };
  if (atual) {
    const { error, count } = await supabase
      .from("bitrix_sync_config")
      .update(valores, { count: "exact" })
      .eq("id", atual.id);
    if (error) throw error;
    assertGravou(count, "Salvar a configuração do Bitrix24");
    return;
  }
  const { error } = await supabase.from("bitrix_sync_config").insert(valores);
  if (error) throw error;
}

/** Mapeamento atual lido FRESCO do banco, para o merge nao pisar em outra aba. */
export async function lerMapeamentoAtual(): Promise<FieldMapping> {
  const atual = await buscarConfig();
  return lerFieldMapping(atual?.field_mapping);
}

export function useBitrixConfig() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: BITRIX_CONFIG_KEY,
    queryFn: buscarConfig,
  });
  const salvar = useMutation({
    mutationFn: salvarConfigBitrix,
    onSuccess: () => qc.invalidateQueries({ queryKey: BITRIX_CONFIG_KEY }),
  });
  return { ...query, salvar };
}
