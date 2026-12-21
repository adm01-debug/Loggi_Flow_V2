import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";
import type { Tables } from "@/integrations/supabase/types";

export type GeoBlockingSettings = Tables<"geo_blocking_settings">;
export type GeoAccessRule = Tables<"geo_access_rules">;
export type GeoBlockedAttempt = Tables<"geo_blocked_attempts">;

const CHAVE_SETTINGS = ["geo-blocking-settings"] as const;
export const CHAVE_REGRAS_ACESSO = ["geo-access-rules"] as const;
const CHAVE_TENTATIVAS = ["geo-blocked-attempts"] as const;

/**
 * Etapa 131 do plano de contratos: as oito chamadas ao banco que moravam em
 * `GeoBlockingPanel.tsx` passam a viver aqui. A tela so desenha e decide o que
 * avisar; ler/gravar e invalidar cache fica no hook.
 */
export function useGeoBlockingSettings(enabled = true) {
  return useQuery({
    queryKey: CHAVE_SETTINGS,
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("geo_blocking_settings")
        .select("*")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useGeoAccessRules(enabled = true) {
  return useQuery({
    queryKey: CHAVE_REGRAS_ACESSO,
    enabled,
    queryFn: async (): Promise<GeoAccessRule[]> => {
      const { data, error } = await supabase
        .from("geo_access_rules")
        .select("*")
        .order("country_name")
        .limit(500);
      if (error) throw error;
      return (data ?? []) as GeoAccessRule[];
    },
  });
}

export function useGeoBlockedAttempts(enabled = true) {
  return useQuery({
    queryKey: CHAVE_TENTATIVAS,
    enabled,
    queryFn: async (): Promise<GeoBlockedAttempt[]> => {
      const { data, error } = await supabase
        .from("geo_blocked_attempts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as GeoBlockedAttempt[];
    },
  });
}

export function useGeoBlockingMutations() {
  const queryClient = useQueryClient();
  const invalidar = (chave: readonly unknown[]) =>
    void queryClient.invalidateQueries({ queryKey: chave });

  const salvarModo = useMutation({
    mutationFn: async ({
      mode,
      idAtual,
    }: {
      mode: string;
      idAtual?: string | null;
    }) => {
      const payload = {
        mode,
        default_action: mode === "whitelist" ? "block" : "allow",
      };
      if (idAtual) {
        const { error, count } = await supabase
          .from("geo_blocking_settings")
          .update(payload, { count: "exact" })
          .eq("id", idAtual);
        if (error) throw error;
        assertGravou(count, "Salvar o modo de bloqueio");
        return;
      }
      const { error } = await supabase.from("geo_blocking_settings").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => invalidar(CHAVE_SETTINGS),
    onError: (e: Error) => toast.error(descreverFalha(e, "salvar o modo de bloqueio")),
  });

  const adicionarPais = useMutation({
    mutationFn: async ({ code, name }: { code: string; name: string }) => {
      const { error } = await supabase
        .from("geo_access_rules")
        .insert({ country_code: code.toUpperCase(), country_name: name });
      if (error) throw error;
    },
    onSuccess: () => invalidar(CHAVE_REGRAS_ACESSO),
    onError: (e: Error) => toast.error(descreverFalha(e, "adicionar o país")),
  });

  const alternarPais = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error, count } = await supabase
        .from("geo_access_rules")
        .update({ is_active: isActive }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Mudar o status do país");
    },
    onSuccess: () => invalidar(CHAVE_REGRAS_ACESSO),
    onError: (e: Error) => toast.error(descreverFalha(e, "mudar o status do país")),
  });

  const removerPais = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("geo_access_rules")
        .delete({ count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Remover o país da whitelist");
    },
    onSuccess: () => invalidar(CHAVE_REGRAS_ACESSO),
    onError: (e: Error) => toast.error(descreverFalha(e, "remover o país")),
  });

  return { salvarModo, adicionarPais, alternarPais, removerPais };
}
