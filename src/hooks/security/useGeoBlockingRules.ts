import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { assertGravou } from "@/lib/conflitoVersao";
import type { Tables } from "@/integrations/supabase/types";

export type GeoBlockingRule = Tables<"geo_blocking_rules">;
export type GeoRuleType = "allow" | "block";

export interface GeoBlockingRuleInput {
  country_code: string;
  country_name: string;
  rule_type: GeoRuleType;
  description: string;
  is_active: boolean;
}

export const GEO_BLOCKING_RULES_KEY = ["geo-blocking-rules"] as const;

export const ROTULO_TIPO_REGRA: Record<GeoRuleType, string> = {
  allow: "Permitir",
  block: "Bloquear",
};

/** Valida o formulário. Devolve a mensagem de erro (PT-BR) ou null. */
export function validarRegraGeo(input: GeoBlockingRuleInput): string | null {
  if (!/^[A-Za-z]{2}$/.test(input.country_code.trim())) {
    return "O código do país deve ter 2 letras (ISO), ex.: BR";
  }
  if (input.country_name.trim().length < 2) return "Informe o nome do país";
  if (input.country_name.trim().length > 80)
    return "O nome do país deve ter até 80 caracteres";
  if (input.rule_type !== "allow" && input.rule_type !== "block")
    return "Escolha o tipo da regra";
  if (input.description.trim().length > 300)
    return "A descrição deve ter até 300 caracteres";
  return null;
}

function paraPayload(input: GeoBlockingRuleInput) {
  return {
    country_code: input.country_code.trim().toUpperCase(),
    country_name: input.country_name.trim(),
    rule_type: input.rule_type,
    description: input.description.trim() || null,
    is_active: input.is_active,
  };
}

function mensagemErro(acao: string, e: Error): string {
  if (
    e.message.includes("unique_country_rule") ||
    e.message.includes("duplicate")
  ) {
    return "Já existe uma regra avançada para este país";
  }
  return `${acao}: ${e.message}`;
}

/** Lista as regras avançadas (public.geo_blocking_rules). Só admin enxerga (RLS). */
export function useGeoBlockingRules(enabled = true) {
  return useQuery({
    queryKey: GEO_BLOCKING_RULES_KEY,
    queryFn: async (): Promise<GeoBlockingRule[]> => {
      const { data, error } = await supabase
        .from("geo_blocking_rules")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled,
  });
}

/** Criar, editar, ativar/desativar e excluir regras avançadas. */
export function useGeoBlockingRuleMutations() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: GEO_BLOCKING_RULES_KEY });

  const criar = useMutation({
    mutationFn: async (input: GeoBlockingRuleInput) => {
      const erro = validarRegraGeo(input);
      if (erro) throw new Error(erro);
      const { error } = await supabase
        .from("geo_blocking_rules")
        .insert({ ...paraPayload(input), created_by: user?.id ?? null });
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      toast.success("Regra avançada criada");
    },
    onError: (e: Error) => toast.error(mensagemErro("Erro ao criar regra", e)),
  });

  const editar = useMutation({
    mutationFn: async ({
      id,
      input,
    }: {
      id: string;
      input: GeoBlockingRuleInput;
    }) => {
      const erro = validarRegraGeo(input);
      if (erro) throw new Error(erro);
      const { error, count } = await supabase
        .from("geo_blocking_rules")
        .update(
          { ...paraPayload(input), updated_at: new Date().toISOString() },
          { count: "exact" },
        )
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Salvar a regra avançada");
    },
    onSuccess: () => {
      refresh();
      toast.success("Regra avançada atualizada");
    },
    onError: (e: Error) => toast.error(mensagemErro("Erro ao salvar regra", e)),
  });

  const alternar = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error, count } = await supabase
        .from("geo_blocking_rules")
        .update(
          { is_active: isActive, updated_at: new Date().toISOString() },
          { count: "exact" },
        )
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Alterar o status da regra avançada");
    },
    onSuccess: () => {
      refresh();
      toast.success("Status da regra atualizado");
    },
    onError: (e: Error) =>
      toast.error(mensagemErro("Erro ao atualizar status", e)),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("geo_blocking_rules")
        .delete({ count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Excluir a regra avançada");
    },
    onSuccess: () => {
      refresh();
      toast.success("Regra avançada excluída");
    },
    onError: (e: Error) =>
      toast.error(mensagemErro("Erro ao excluir regra", e)),
  });

  return { criar, editar, alternar, excluir };
}
