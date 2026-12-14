import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import { enfileirar } from "@/lib/filaPendencias";

/**
 * Exclusão definitiva de uma ocorrência registrada por engano. A tabela não
 * tem `deleted_at` (sem lixeira) e o DELETE é só para admin: sem `count` o RLS
 * que esconde a linha responde sucesso com zero linhas e a tela avisaria
 * "excluída" sem ter apagado nada. Nenhuma FK aponta para `ocorrencias`, então
 * o banco não bloqueia o delete; falha de FK futura cai no toast de erro.
 */
export function useExcluirOcorrencia(options?: { onExcluida?: () => void }) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      // Exclusao feita sem internet vai para a fila do aparelho; o dreno
      // reenvia o delete por id quando a conexao volta.
      if (!navigator.onLine) {
        enfileirar("delete", "ocorrencias", { id });
        return { offline: true };
      }
      const { error, count } = await supabase
        .from("ocorrencias")
        .delete({ count: "exact" })
        .eq("id", id);

      if (error) throw error;
      assertGravou(count, "Excluir a ocorrência");
      return { offline: false };
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["ocorrencias"] });
      toast.success(
        res?.offline
          ? "Exclusão salva no aparelho. Ela vai ao servidor quando a internet voltar."
          : "Ocorrência excluída!",
      );
      options?.onExcluida?.();
    },
    onError: (error: Error) => {
      toast.error("Erro ao excluir ocorrência: " + error.message);
    },
  });
}
