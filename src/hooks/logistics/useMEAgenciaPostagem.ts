import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { useDebounce } from "@/hooks/common/useDebounce";
import { meApi } from "@/hooks/logistics/melhorEnvioStore";
import { useMelhorEnvio } from "@/hooks/logistics/useMelhorEnvio";
import { textoDeFalha } from "@/lib/mensagensErro";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import type { MEAgency } from "@/components/melhorenvio/types";

export interface AgenciaPadrao {
  id: number;
  name: string;
}

/**
 * A agência padrão de cada transportadora fica em `business_rules_config`
 * (leitura para autenticado, escrita só para admin): vale para toda a empresa.
 */
export const chaveAgenciaPadrao = (transportadoraId: number) =>
  `melhor_envio_agencia_padrao_${transportadoraId}`;

function lerAgenciaPadrao(valor: unknown): AgenciaPadrao | null {
  const v = valor as { id?: unknown; name?: unknown } | null;
  const id = Number(v?.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  return { id, name: typeof v?.name === "string" ? v.name : `Agência ${id}` };
}

function listaDeAgencias(resposta: unknown): MEAgency[] {
  const dados = (resposta as { data?: unknown } | null)?.data ?? resposta;
  return Array.isArray(dados) ? (dados as MEAgency[]) : [];
}

export function useMEAgenciaPostagem(
  transportadora: { id: number; name: string } | undefined,
  origem: { state_abbr: string; city: string },
) {
  const queryClient = useQueryClient();
  const { user, isAdmin } = useAuth();
  const { meAvailable } = useMelhorEnvio();
  const id = transportadora?.id ?? 0;
  const uf = origem.state_abbr.trim();
  // a cidade é digitada letra a letra: sem o atraso, cada tecla vira uma chamada
  const cidade = useDebounce(origem.city.trim(), 500);

  const agencias = useQuery({
    queryKey: ["me-agencias", id, uf, cidade],
    queryFn: async () =>
      listaDeAgencias(
        await meApi("listarAgencias", {
          company: String(id),
          state: uf,
          city: cidade,
        }),
      ),
    enabled: meAvailable && id > 0 && uf.length === 2,
    retry: false,
    staleTime: QUERY_STALE_TIME.STATIC,
  });

  const padrao = useQuery({
    queryKey: ["me-agencia-padrao", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("business_rules_config")
        .select("value")
        .eq("key", chaveAgenciaPadrao(id))
        .maybeSingle();
      if (error) throw error;
      return lerAgenciaPadrao(data?.value);
    },
    enabled: id > 0,
  });

  const salvarPadrao = useMutation({
    mutationFn: async (agencia: AgenciaPadrao) => {
      const { error } = await supabase.from("business_rules_config").upsert(
        {
          key: chaveAgenciaPadrao(id),
          value: { id: agencia.id, name: agencia.name },
          description: `Agência de postagem padrão no Melhor Envio — ${transportadora?.name}`,
          updated_at: new Date().toISOString(),
          updated_by: user?.id ?? null,
        },
        { onConflict: "key" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me-agencia-padrao", id] });
      queryClient.invalidateQueries({ queryKey: ["parametros-de-negocio"] });
      toast.success("Agência padrão salva!");
    },
    onError: (e: Error) =>
      toast.error(textoDeFalha("salvar a agência padrão", e)),
  });

  return { agencias, padrao, salvarPadrao, podeSalvarPadrao: isAdmin };
}
