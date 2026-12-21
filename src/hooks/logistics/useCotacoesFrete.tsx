import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from "@/hooks/auth/useAuth";
import { toast } from 'sonner';
import { logisticsService, type CotacaoFrete } from '@/services/api/logisticsService';
import { textoDeFalha } from "@/lib/mensagensErro";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

export type { CotacaoFrete };

export function useCotacoesFrete() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: cotacoes = [], isLoading } = useQuery({
    queryKey: ['cotacoes-frete'],
    queryFn: () => logisticsService.fetchCotacoes(),
    enabled: !!user?.id,
    staleTime: QUERY_STALE_TIME.LOGS,
  });

  const selectCotacao = useMutation({
    mutationFn: ({ id, entregaId }: { id: string; entregaId: string }) => 
      logisticsService.selectCotacao(id, entregaId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cotacoes-frete'] });
      toast.success('Cotação selecionada!');
    },
    onError: (e: Error) => toast.error(textoDeFalha("vincular a cotação à entrega", e)),
  });

  const deleteCotacao = useMutation({
    mutationFn: (id: string) => logisticsService.deleteCotacao(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cotacoes-frete'] });
      toast.success('Cotação removida!');
    },
    onError: (e: Error) => toast.error(textoDeFalha("excluir a cotação", e)),
  });

  return { cotacoes, isLoading, selectCotacao, deleteCotacao };
}
