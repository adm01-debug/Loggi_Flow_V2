import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type TableName = keyof Database["public"]["Tables"];

/** Tempo que o aviso "Desfazer" fica na tela depois de mover para a lixeira. */
const DESFAZER_MS = 10_000;

export function useSoftDelete(
  tableName: TableName,
  queryKeysToInvalidate: string[][],
) {
  const queryClient = useQueryClient();

  const softDeleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (
        supabase.from(tableName) as unknown as {
          update: (v: Record<string, unknown>) => {
            eq: (c: string, v: string) => Promise<{ error: Error | null }>;
          };
        }
      )
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);

      if (error) throw error;
      // Sem insert manual em audit_logs: as 6 tabelas com deleted_at tem o trigger
      // public.audit_log_trigger (AFTER INSERT/UPDATE/DELETE, por linha), que ja grava
      // old_data/new_data reais. O insert daqui gravava uma segunda linha, mais pobre
      // ("status: deleted_at_set"), duplicando a auditoria de cada exclusao.
    },
    onSuccess: (_data, id) => {
      queryKeysToInvalidate.forEach((key) =>
        queryClient.invalidateQueries({ queryKey: key }),
      );
      // Etapa 073 do plano de UX: como a exclusao aqui e logica (deleted_at), o
      // aviso de sucesso oferece "Desfazer" por 10 s em vez de so informar.
      toast.success("Item movido para a lixeira", {
        action: {
          label: "Desfazer",
          onClick: () => restoreMutation.mutate(id),
        },
        duration: DESFAZER_MS,
      });
    },
    onError: (error) => {
      console.error(`Error soft deleting from ${tableName}:`, error);
      toast.error("Erro ao remover item");
    },
  });

  // `onSuccess` deste mutation precisa do proprio `restoreMutation` para o botao
  // "Desfazer": por isso ele e declarado como `function` (hoisted) antes de tudo.
  const restoreMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (
        supabase.from(tableName) as unknown as {
          update: (v: Record<string, unknown>) => {
            eq: (c: string, v: string) => Promise<{ error: Error | null }>;
          };
        }
      )
        .update({ deleted_at: null })
        .eq("id", id);

      if (error) throw error;
      return id;
    },
    onSuccess: () => {
      queryKeysToInvalidate.forEach((key) =>
        queryClient.invalidateQueries({ queryKey: key }),
      );
      toast.success("Item restaurado com sucesso");
    },
    onError: (error) => {
      console.error(`Error restoring to ${tableName}:`, error);
      toast.error("Erro ao restaurar item");
    },
  });

  return {
    softDelete: softDeleteMutation.mutate,
    isDeleting: softDeleteMutation.isPending,
    restore: restoreMutation.mutate,
    isRestoring: restoreMutation.isPending,
  };
}
