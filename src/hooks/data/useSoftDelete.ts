import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type TableName = keyof Database["public"]["Tables"];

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
    onSuccess: () => {
      queryKeysToInvalidate.forEach((key) =>
        queryClient.invalidateQueries({ queryKey: key }),
      );
      toast.success("Item movido para a lixeira");
    },
    onError: (error) => {
      console.error(`Error soft deleting from ${tableName}:`, error);
      toast.error("Erro ao remover item");
    },
  });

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
