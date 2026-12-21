import { supabase } from "@/integrations/supabase/client";
import { textoDeFalha } from "@/lib/mensagensErro";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/**
 * Apuração do frete final da entrega.
 *
 * Medido em 2026-12-17: a RPC `loggi_apurar_frete_final` existe no banco
 * (`supabase/migrations/20261215160000_prazo_despacho_e_frete_apurado.sql`) e
 * não tinha nenhum chamador — nem em `src/`, nem em `supabase/functions/`, nem
 * em cron, trigger ou outra função. Consequência: `entregas.valor_frete` nunca
 * era escrito pelo app, e todo relatório de custo que lê essa coluna
 * (`useLogisticsCosts`, `useCostAlerts`, `FreteSobreNfPanel`) ficava sem o
 * valor real cobrado pela transportadora.
 *
 * A RPC é `SECURITY DEFINER`: valida frete negativo, confere que a entrega
 * existe e não está apagada (`deleted_at`), grava `valor_frete`,
 * `frete_estimado` e carimba `frete_final_apurado_em`. O `UPDATE` dispara o
 * trigger `eventos_loggi_frete_final`, que publica `frete_final.apurado` no
 * outbox para o Champions.
 *
 * O EXECUTE da RPC é só para `service_role` (medido no mesmo snapshot), então a
 * escrita passa pela edge `frete-final-apurar`, que exige papel `admin`. A
 * leitura abaixo é direta: `entregas` tem policy e grant para `authenticated`.
 *
 * Quem decide o valor é a operação, não o arquivo: o CT-e só sugere
 * (`src/components/shipping/ImportarXmlCte.tsx:15-20` registra que divergência
 * de frete não se corrige sozinha, porque reajuste é combinado com a
 * transportadora).
 */

export interface FreteApurado {
  valorFrete: number | null;
  freteEstimado: number | null;
  apuradoEm: string | null;
}

export function useFreteApurado(entregaId: string) {
  return useQuery({
    queryKey: ["frete-apurado", entregaId],
    queryFn: async (): Promise<FreteApurado> => {
      const { data, error } = await supabase
        .from("entregas")
        .select("valor_frete, frete_estimado, frete_final_apurado_em")
        .eq("id", entregaId)
        .maybeSingle();
      if (error) throw error;
      return {
        valorFrete: data?.valor_frete ?? null,
        freteEstimado: data?.frete_estimado ?? null,
        apuradoEm: data?.frete_final_apurado_em ?? null,
      };
    },
    enabled: entregaId !== "",
    staleTime: QUERY_STALE_TIME.DYNAMIC,
  });
}

/**
 * Lê o valor digitado em reais.
 * Aceita `1234.56` e `1.234,56`; recusa vazio, texto e negativo — a própria RPC
 * recusa negativo com `frete_real_invalido`, e errar aqui é mais barato.
 */
export function lerFreteEmReais(
  texto: string,
): { ok: true; valor: number } | { ok: false; erro: string } {
  const limpo = texto.trim();
  if (limpo === "") return { ok: false, erro: "Informe o frete real cobrado." };
  const normalizado = limpo.includes(",")
    ? limpo.replace(/\./g, "").replace(",", ".")
    : limpo;
  const valor = Number(normalizado);
  if (!Number.isFinite(valor)) {
    return { ok: false, erro: "Valor inválido. Use 1234.56 ou 1.234,56." };
  }
  if (valor < 0) return { ok: false, erro: "O frete não pode ser negativo." };
  return { ok: true, valor: Math.round(valor * 100) / 100 };
}

export interface ApuracaoDeFrete {
  entregaId: string;
  freteReal: number;
  freteEstimado?: number | null;
}

export function useApurarFreteFinal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (apuracao: ApuracaoDeFrete): Promise<void> => {
      const { data, error } = await supabase.functions.invoke(
        "frete-final-apurar",
        {
          body: {
            entrega_id: apuracao.entregaId,
            frete_real: apuracao.freteReal,
            frete_estimado: apuracao.freteEstimado ?? null,
          },
        },
      );
      if (error) throw error;
      const corpo = data as { success?: boolean; error?: string } | null;
      if (!corpo?.success) throw new Error(corpo?.error ?? "RPC_FALHOU");
    },
    onSuccess: (_nada, apuracao) => {
      queryClient.invalidateQueries({
        queryKey: ["frete-apurado", apuracao.entregaId],
      });
      toast.success("Frete final apurado e publicado para o Champions.");
    },
    onError: (e: Error) => toast.error(textoDeFalha("apurar o frete final", e)),
  });
}
