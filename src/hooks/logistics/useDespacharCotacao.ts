import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { textoDeFalha } from "@/lib/mensagensErro";
import {
  logisticsService,
  type EntregaParaCotacao,
  type NovaCotacaoFrete,
} from "@/services/api/logisticsService";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/**
 * Etapa 086: alimenta o passo "despachar" do fluxo de cotacao. Lista as
 * entregas que ainda podem receber transportadora e grava a cotacao escolhida
 * em `cotacoes_frete`, ja marcada como selecionada.
 */
export function useDespacharCotacao() {
  const queryClient = useQueryClient();

  const {
    data: entregas = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["entregas-para-cotacao"],
    queryFn: () => logisticsService.fetchEntregasParaCotacao(),
    staleTime: QUERY_STALE_TIME.LOGS,
  });

  const confirmar = useMutation({
    mutationFn: (nova: NovaCotacaoFrete) =>
      logisticsService.createCotacao(nova),
    onSuccess: (_dados, nova) => {
      queryClient.invalidateQueries({ queryKey: ["cotacoes-frete"] });
      queryClient.invalidateQueries({
        queryKey: ["entregas-para-cotacao"],
      });
      queryClient.invalidateQueries({ queryKey: ["entregas"] });
      toast.success(
        `Despacho registrado para a entrega ${nova.entrega_id.slice(0, 8)}`,
      );
    },
    onError: (e: Error) => toast.error(textoDeFalha("despachar a cotação", e)),
  });

  return { entregas, isLoading, isError, refetch, confirmar };
}

export type { EntregaParaCotacao, NovaCotacaoFrete };
