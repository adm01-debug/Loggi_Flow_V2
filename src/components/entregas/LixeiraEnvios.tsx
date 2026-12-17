import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";

interface EntregaExcluida {
  id: string;
  numero_entrega: string | null;
  endereco_entrega: string | null;
  contato_cliente: string | null;
  status: string;
  deleted_at: string | null;
  cliente: {
    id: string;
    razao_social: string | null;
    nome_fantasia: string | null;
  } | null;
}

interface LixeiraEnviosProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const formatarExclusao = (deletedAt: string | null) => {
  if (!deletedAt) return "-";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(deletedAt));
};

/**
 * Lixeira de envios. O botão Excluir de `Envios` já gravava `deleted_at`, mas
 * nenhuma tela listava os excluídos: o "Restaurar" de `useBulkActions` existia
 * sem consumidor e o envio apagado só voltava por SQL. Aqui a exclusão vira
 * reversível pela própria interface.
 */
export function LixeiraEnvios({ open, onOpenChange }: LixeiraEnviosProps) {
  const qc = useQueryClient();

  const {
    data: excluidos = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["entregas-lixeira"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entregas")
        .select(
          `id, numero_entrega, endereco_entrega, contato_cliente, status, deleted_at,
           cliente:clientes(id, razao_social, nome_fantasia)`,
        )
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data as unknown as EntregaExcluida[];
    },
  });

  const restaurarMut = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error, count } = await supabase
        .from("entregas")
        .update({ deleted_at: null }, { count: "exact" })
        .in("id", ids);
      if (error) throw error;
      if (!count) throw new Error("Nenhum envio foi restaurado");
      return count;
    },
    onSuccess: (count) => {
      qc.invalidateQueries({ queryKey: ["entregas"] });
      qc.invalidateQueries({ queryKey: ["entregas-lixeira"] });
      toast.success(
        count === 1 ? "Envio restaurado" : `${count} envios restaurados`,
      );
    },
    onError: (e: Error) => toast.error(`Erro ao restaurar: ${e.message}`),
  });

  const idsExcluidos = excluidos.map((e) => e.id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trash2 className="h-5 w-5" /> Lixeira de envios
          </DialogTitle>
        </DialogHeader>

        {isLoading && (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando...
          </div>
        )}

        {error && (
          <ErrorState
            title="Não foi possível carregar a lixeira"
            description={(error as Error).message}
            onRetry={() => refetch()}
          />
        )}

        {!isLoading && !error && excluidos.length === 0 && (
          <EmptyState
            title="Lixeira vazia"
            description="Nenhum envio foi excluído."
          />
        )}

        {!isLoading && !error && excluidos.length > 0 && (
          <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
            {excluidos.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between gap-3 rounded-xl border p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {e.numero_entrega || "Sem número"} ·{" "}
                    {e.cliente?.nome_fantasia ||
                      e.cliente?.razao_social ||
                      "Sem cliente"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {e.endereco_entrega || "Sem endereço"} · excluído em{" "}
                    {formatarExclusao(e.deleted_at)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => restaurarMut.mutate([e.id])}
                  disabled={restaurarMut.isPending}
                >
                  <RotateCcw className="mr-2 h-4 w-4" /> Restaurar
                </Button>
              </div>
            ))}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          <Button
            onClick={() => restaurarMut.mutate(idsExcluidos)}
            disabled={idsExcluidos.length === 0 || restaurarMut.isPending}
          >
            <RotateCcw className="mr-2 h-4 w-4" /> Restaurar todos (
            {idsExcluidos.length})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
