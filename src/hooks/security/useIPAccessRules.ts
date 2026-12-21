import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { assertGravou } from "@/lib/conflitoVersao";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";

export interface IPAccessRule {
  id: string;
  ip_pattern: string;
  rule_type: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export const IP_ACCESS_RULES_KEY = ["ip-access-rules"] as const;

/**
 * Etapa 131 do plano de contratos: as quatro chamadas que moravam dentro de
 * `IPAccessControl.tsx` passam a viver aqui. Componente so desenha; regra de
 * leitura/escrita fica no hook, testavel sem renderizar a tela.
 */
export function useIPAccessRules(enabled = true) {
  return useQuery({
    queryKey: IP_ACCESS_RULES_KEY,
    enabled,
    queryFn: async (): Promise<IPAccessRule[]> => {
      const { data, error } = await supabase
        .from("ip_access_rules")
        .select("id, ip_pattern, rule_type, description, is_active, created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as IPAccessRule[];
    },
  });
}

export function useIPAccessRuleMutations() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: IP_ACCESS_RULES_KEY });

  const adicionar = useMutation({
    mutationFn: async (regra: {
      ip_pattern: string;
      description: string;
      rule_type: "whitelist" | "blacklist";
    }) => {
      const { error } = await supabase.from("ip_access_rules").insert({
        ip_pattern: regra.ip_pattern,
        description: regra.description || null,
        rule_type: regra.rule_type,
        created_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => void refresh(),
    onError: (e: Error) => toast.error(descreverFalha(e, "adicionar a regra de IP")),
  });

  const alternar = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error, count } = await supabase
        .from("ip_access_rules")
        .update({ is_active, updated_at: new Date().toISOString() }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Atualizar a regra de IP");
    },
    onSuccess: () => void refresh(),
    onError: (e: Error) => toast.error(descreverFalha(e, "atualizar a regra de IP")),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("ip_access_rules")
        .delete({ count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Remover a regra de IP");
    },
    onSuccess: () => void refresh(),
    onError: (e: Error) => toast.error(descreverFalha(e, "remover a regra de IP")),
  });

  return { adicionar, alternar, excluir };
}
