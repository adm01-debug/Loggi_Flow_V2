import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { enfileirar } from "@/lib/filaPendencias";

/**
 * E699: a ocorrencia e trabalho de alguem.
 * Abrir = assumir com prazo; encerrar = fechar dizendo o que foi feito (sem
 * solucao o banco recusa). Quem pode operar e o banco quem decide.
 */
export function useAbrirTarefaOcorrencia(options?: {
  onAbriu?: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: async ({
      id,
      responsavelId,
      prazoHoras,
    }: {
      id: string;
      responsavelId: string | null;
      prazoHoras: number;
    }) => {
      // As RPCs entram em types.ts (gerado do banco) depois da migration.
      const { error } = await supabase.rpc(
        "ocorrencia_abrir_tarefa" as never,
        {
          p_ocorrencia_id: id,
          p_responsavel_id: responsavelId,
          p_prazo_horas: prazoHoras,
        } as never,
      );
      if (error) throw error;
    },
    onSuccess: (_r, v) => {
      queryClient.invalidateQueries({ queryKey: ["ocorrencias"] });
      queryClient.invalidateQueries({ queryKey: ["ocorrencias-prazo"] });
      toast.success("Tarefa aberta! Prazo de " + v.prazoHoras + "h.");
      options?.onAbriu?.(v.id);
    },
    onError: (e: Error) => toast.error("Erro ao abrir a tarefa: " + e.message),
  });
}

export function useEncerrarOcorrencia(options?: {
  onEncerrou?: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: async ({ id, solucao }: { id: string; solucao: string }) => {
      // Resolver na rua sem internet: a fila guarda a alteracao, com a solucao, por id.
      if (!navigator.onLine) {
        enfileirar("update", "ocorrencias", {
          id,
          resolvida: true,
          data_resolucao: new Date().toISOString(),
          acao_tomada: solucao,
        });
        return { offline: true };
      }
      const { error } = await supabase.rpc(
        "ocorrencia_encerrar" as never,
        {
          p_ocorrencia_id: id,
          p_solucao: solucao,
        } as never,
      );
      if (error) throw error;
      return { offline: false };
    },
    onSuccess: (res, v) => {
      queryClient.invalidateQueries({ queryKey: ["ocorrencias"] });
      queryClient.invalidateQueries({ queryKey: ["ocorrencias-prazo"] });
      toast.success(
        res.offline
          ? "Resolução salva no aparelho. Ela vai ao servidor quando a internet voltar."
          : "Ocorrência encerrada!",
      );
      options?.onEncerrou?.(v.id);
    },
    onError: (e: Error) => toast.error("Erro ao encerrar: " + e.message),
  });
}

/** Prazos estourados: alimenta o aviso do topo da tela. */
export function usePrazosVencidos() {
  return useQuery({
    queryKey: ["ocorrencias-prazo"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "ocorrencias_prazo_vencido" as never,
      );
      if (error) throw error;
      return (data ?? []) as Array<{
        ocorrencia_id: string;
        atraso_horas: number;
      }>;
    },
    staleTime: 60_000,
  });
}
