import { useState, useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { assertGravou } from "@/lib/conflitoVersao";
import { playSuccessSound, playErrorSound } from "@/utils/celebrationSounds";
import type { Database } from "@/integrations/supabase/types";

type TableNames = keyof Database["public"]["Tables"];

type DynamicTable = {
  update: (
    v: Record<string, unknown>,
    opts: { count: "exact" },
  ) => {
    in: (
      c: string,
      v: string[],
    ) => Promise<{ error: Error | null; count: number | null }>;
  };
};

export interface BulkAction<T> {
  id: string;
  label: string;
  icon?: React.ReactNode;
  variant?: "default" | "destructive";
  confirm?: { title: string; description: string };
  handler?: (items: T[]) => Promise<void>;
}

interface BulkActionOptions {
  table: TableNames;
  queryKey: string[];
  onSuccess?: () => void;
}

/**
 * Seleção em lote + mutações em lote para uma tabela.
 *
 * **Não existe exclusão física aqui de propósito.** Havia um `bulkDelete` que
 * apagava a linha de verdade com a tabela em variável: como o nome da
 * tabela não é literal, o gate `npm run validate:soft-delete` não o enxergava, e
 * qualquer chamada com `clientes`, `coletas`, `entregas`, `fornecedores`,
 * `fretes_internos` ou `transportadoras` apagaria o dado de verdade, contra
 * `docs/SOFT_DELETE_POLICY.md`. O método não tinha nenhum consumidor. Use
 * `bulkSoftDelete` (grava `deleted_at`) e `bulkRestore`; exclusão física legítima
 * é feita em edge function com `service_role`.
 */
export function useBulkActions<T extends { id: string }>(
  options: BulkActionOptions,
) {
  const { table, queryKey, onSuccess } = options;
  const queryClient = useQueryClient();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const toggle = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  }, []);

  const selectAll = useCallback((items: T[]) => {
    setSelectedIds(items.map((i) => i.id));
  }, []);
  const clearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);
  const isSelected = useCallback(
    (id: string) => selectedIds.includes(id),
    [selectedIds],
  );

  const bulkUpdateMutation = useMutation({
    mutationFn: async ({ ids, data }: { ids: string[]; data: Partial<T> }) => {
      setIsProcessing(true);
      const { error, count } = await (
        supabase.from(table) as unknown as DynamicTable
      )
        .update(data, { count: "exact" })
        .in("id", ids);
      if (error) throw error;
      assertGravou(count, "Atualizar os itens");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      clearSelection();
      toast.success(`${selectedIds.length} itens atualizados`);
      playSuccessSound();
      onSuccess?.();
    },
    onError: () => {
      toast.error("Erro ao atualizar");
      playErrorSound();
    },
    onSettled: () => setIsProcessing(false),
  });

  const bulkSoftDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      setIsProcessing(true);
      const { error, count } = await (
        supabase.from(table) as unknown as DynamicTable
      )
        .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
        .in("id", ids);
      if (error) throw error;
      assertGravou(count, "Mover os itens para a lixeira");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      clearSelection();
      toast.success(`${selectedIds.length} itens movidos para lixeira`);
      playSuccessSound();
      onSuccess?.();
    },
    onError: () => {
      toast.error("Erro ao mover para lixeira");
      playErrorSound();
    },
    onSettled: () => setIsProcessing(false),
  });

  const bulkRestoreMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      setIsProcessing(true);
      const { error, count } = await (
        supabase.from(table) as unknown as DynamicTable
      )
        .update({ deleted_at: null }, { count: "exact" })
        .in("id", ids);
      if (error) throw error;
      assertGravou(count, "Restaurar os itens");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      clearSelection();
      toast.success(`${selectedIds.length} itens restaurados`);
      playSuccessSound();
      onSuccess?.();
    },
    onError: () => {
      toast.error("Erro ao restaurar");
      playErrorSound();
    },
    onSettled: () => setIsProcessing(false),
  });

  return {
    selectedIds,
    toggle,
    selectAll,
    clearSelection,
    isSelected,
    isProcessing,
    selectedCount: selectedIds.length,
    bulkSoftDelete: () => bulkSoftDeleteMutation.mutate(selectedIds),
    bulkRestore: () => bulkRestoreMutation.mutate(selectedIds),
    bulkUpdate: (data: Partial<T>) =>
      bulkUpdateMutation.mutate({ ids: selectedIds, data }),
  };
}
