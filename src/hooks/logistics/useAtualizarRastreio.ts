import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Etapa 090 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS: rastreio
 * unitario sob demanda. O operador que esta olhando um envio parado nao
 * precisa esperar o ciclo do cron — e a `braspress-sync` responde o motivo
 * quando o envio ja saiu da fila (entregue, cancelado, fora da janela), em vez
 * de gastar consulta na transportadora.
 *
 * O limite (10/min por IP) mora na edge function; aqui so traduzimos a
 * resposta para o operador e recarregamos o que a tela mostra.
 */
interface RespostaDoSync {
  ok?: boolean;
  error?: string;
  consultados?: number;
  atualizados?: number;
  eventosNovos?: number;
  parados?: Array<{ envioId: string; motivo: string; detalhe: string }>;
  falhas?: Array<{ envioId: string; erro: string }>;
}

export function useAtualizarRastreio() {
  const queryClient = useQueryClient();
  const [envioEmAtualizacao, setEnvioEmAtualizacao] = useState<string | null>(
    null,
  );

  const atualizarAgora = async (envioId: string) => {
    setEnvioEmAtualizacao(envioId);
    try {
      const { data, error } = await supabase.functions.invoke(
        "braspress-sync",
        { body: { envioId } },
      );
      if (error) throw error;

      const resposta = (data ?? {}) as RespostaDoSync;
      if (resposta.ok === false) {
        toast.error(
          resposta.error === "rate_limited"
            ? "Muitas atualizações seguidas. Tente de novo em 1 minuto."
            : `Não foi possível atualizar: ${resposta.error ?? "erro desconhecido"}`,
        );
        return;
      }

      const parado = resposta.parados?.find((p) => p.envioId === envioId);
      if (parado) {
        // Nao e erro: o envio simplesmente nao esta mais na fila de rastreio.
        toast.info(parado.detalhe || "Este envio saiu da fila de rastreio.");
        return;
      }

      const falha = resposta.falhas?.find((f) => f.envioId === envioId);
      if (falha) {
        toast.error(`A transportadora recusou a consulta: ${falha.erro}`);
        return;
      }

      if ((resposta.consultados ?? 0) === 0) {
        toast.info("Nada para consultar neste envio agora.");
        return;
      }

      const novos = resposta.eventosNovos ?? 0;
      toast.success(
        novos > 0
          ? `Rastreio atualizado: ${novos} evento(s) novo(s).`
          : "Rastreio consultado: nenhum evento novo.",
      );
      await queryClient.invalidateQueries({
        predicate: (query) =>
          String(query.queryKey[0]).startsWith("unified-tracking"),
      });
    } catch (erro) {
      toast.error(
        erro instanceof Error
          ? `Falha ao atualizar o rastreio: ${erro.message}`
          : "Falha ao atualizar o rastreio.",
      );
    } finally {
      setEnvioEmAtualizacao(null);
    }
  };

  return { atualizarAgora, envioEmAtualizacao };
}
