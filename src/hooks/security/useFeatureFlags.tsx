import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { textoDeFalha } from "@/lib/mensagensErro";
import { assertGravou } from "@/lib/conflitoVersao";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

export function useFeatureFlag(key: string) {
  const { data, isLoading } = useQuery({
    queryKey: ["feature-flags", key],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feature_flags")
        .select("is_enabled")
        .eq("key", key)
        .maybeSingle();

      if (error) throw error;
      return data?.is_enabled ?? false;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  return { isEnabled: !!data, isLoading };
}

/** Flag que guarda a decisão de aprovação da coleta pós-faturamento (etapa 077). */
export const FLAG_COLETA_POS_FATURAMENTO = "carrier:rodonaves:pickup-after-invoice";

export interface ModoAprovacaoColeta {
  /** `automatica` = a coleta é criada sem clique; `confirmar` = o operador decide. */
  modo: "automatica" | "confirmar";
  /** `true` enquanto a configuração não chegou do banco. */
  isLoading: boolean;
}

/**
 * Lê `metadata.modo_coleta` da flag da coleta pós-faturamento. Padrão é
 * `confirmar` — sem configuração salva, nenhum agendamento acontece sozinho.
 */
export function useModoAprovacaoColeta(): ModoAprovacaoColeta {
  const { data, isLoading } = useQuery({
    queryKey: ["feature-flags", FLAG_COLETA_POS_FATURAMENTO, "modo_coleta"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feature_flags")
        .select("is_enabled, metadata")
        .eq("key", FLAG_COLETA_POS_FATURAMENTO)
        .maybeSingle();
      if (error) throw error;
      const modo = (data?.metadata as { modo_coleta?: string } | null)
        ?.modo_coleta;
      return String(modo ?? "").trim().toLowerCase() === "automatica"
        ? ("automatica" as const)
        : ("confirmar" as const);
    },
    staleTime: QUERY_STALE_TIME.STATIC,
  });

  return { modo: data ?? "confirmar", isLoading };
}

export function useFeatureFlags() {
  const { data, isLoading } = useQuery({
    queryKey: ["feature-flags"],
    queryFn: async () => {
      const { data, error } = await supabase.from("feature_flags").select("*");

      if (error) throw error;
      return data ?? [];
    },
    staleTime: QUERY_STALE_TIME.STATIC,
  });

  return { flags: data ?? [], isLoading };
}

export interface FeatureFlag {
  id: string;
  key: string;
  is_enabled: boolean;
  description: string | null;
  metadata: Record<string, unknown> | null;
  updated_at: string;
}

const FEATURE_FLAGS_QUERY_KEY = ["feature-flags"] as const;

/**
 * Lista completa das flags com metadata, para a tela de administração.
 * RLS: SELECT liberado a qualquer autenticado; UPDATE só para admin.
 */
export function useFeatureFlagsAdmin() {
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: [...FEATURE_FLAGS_QUERY_KEY, "admin"],
    queryFn: async (): Promise<FeatureFlag[]> => {
      const { data, error } = await supabase
        .from("feature_flags")
        .select("id, key, is_enabled, description, metadata, updated_at")
        .order("key");

      if (error) throw error;
      return (data ?? []) as FeatureFlag[];
    },
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: FEATURE_FLAGS_QUERY_KEY });
  };

  const toggleFlag = useMutation({
    mutationFn: async ({
      id,
      isEnabled,
    }: {
      id: string;
      isEnabled: boolean;
    }) => {
      const { error, count } = await supabase
        .from("feature_flags")
        .update(
          { is_enabled: isEnabled, updated_at: new Date().toISOString() },
          { count: "exact" },
        )
        .eq("id", id);

      if (error) throw error;
      assertGravou(count, "Alterar a flag");
      return isEnabled;
    },
    onSuccess: (isEnabled) => {
      invalidate();
      toast.success(isEnabled ? "Flag ativada" : "Flag desativada");
    },
    onError: (err: Error) =>
      toast.error(textoDeFalha("salvar as alterações", err.message)),
  });

  const setMetadataNumber = useMutation({
    mutationFn: async ({
      id,
      metadata,
      field,
      value,
    }: {
      id: string;
      metadata: Record<string, unknown> | null;
      field: string;
      value: number;
    }) => {
      const { error, count } = await supabase
        .from("feature_flags")
        .update(
          {
            metadata: { ...(metadata ?? {}), [field]: value } as Json,
            updated_at: new Date().toISOString(),
          },
          { count: "exact" },
        )
        .eq("id", id);

      if (error) throw error;
      assertGravou(count, "Salvar o valor da flag");
      return value;
    },
    onSuccess: (value) => {
      invalidate();
      toast.success(`Valor salvo: ${value}`);
    },
    onError: (err: Error) =>
      toast.error(textoDeFalha("salvar as alterações", err.message)),
  });

  const setMetadataString = useMutation({
    mutationFn: async ({
      id,
      metadata,
      field,
      value,
    }: {
      id: string;
      metadata: Record<string, unknown> | null;
      field: string;
      value: string;
    }) => {
      const { error, count } = await supabase
        .from("feature_flags")
        .update(
          {
            metadata: { ...(metadata ?? {}), [field]: value } as Json,
            updated_at: new Date().toISOString(),
          },
          { count: "exact" },
        )
        .eq("id", id);

      if (error) throw error;
      assertGravou(count, "Salvar o valor da flag");
      return value;
    },
    onSuccess: (value) => {
      invalidate();
      toast.success(`Valor salvo: ${value}`);
    },
    onError: (err: Error) =>
      toast.error(textoDeFalha("salvar as alterações", err.message)),
  });

  return {
    flags: data ?? [],
    isLoading,
    error: error as Error | null,
    refetch,
    toggleFlag,
    setMetadataNumber,
    setMetadataString,
  };
}
