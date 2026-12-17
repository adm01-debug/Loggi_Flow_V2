import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useOnlineStatus } from "@/hooks/common/useOnlineStatus";
import { drenarFila, EVENTO_DRENAR, type ClienteDaFila } from "@/lib/drenarFila";
import { lerFila } from "@/lib/filaPendencias";

/**
 * Ponto unico de reconexao da fila sem conexao: quando a internet volta (ou o
 * app abre ja online com fila guardada), as operacoes salvas no aparelho sao
 * reenviadas. Sem isso o aviso e a tela de pendencias prometiam um reenvio que
 * nao existia.
 */
export function DrenarFilaOffline() {
  const { isOnline } = useOnlineStatus();
  const emAndamento = useRef(false);

  const drenar = useCallback(() => {
    if (emAndamento.current || lerFila().length === 0) return;

    emAndamento.current = true;
    // O cliente do Supabase e generico demais para o tipo estreito da fila.
    void drenarFila(supabase as unknown as ClienteDaFila)
      .then((resumo) => {
        if (resumo.enviadas > 0) {
          toast.success(
            resumo.enviadas === 1
              ? "1 operação pendente foi enviada ao servidor."
              : `${resumo.enviadas} operações pendentes foram enviadas ao servidor.`,
          );
        }
        if (resumo.falhas > 0) {
          toast.error(
            `${resumo.falhas} operação(ões) continuam em /pendencias.`,
          );
        }
      })
      .catch(() => {
        toast.error("Não foi possível reenviar as operações pendentes.");
      })
      .finally(() => {
        emAndamento.current = false;
      });
  }, []);

  useEffect(() => {
    if (!isOnline) return;
    drenar();
  }, [isOnline, drenar]);

  useEffect(() => {
    const aoPedirReenvio = () => drenar();
    window.addEventListener(EVENTO_DRENAR, aoPedirReenvio);
    return () => window.removeEventListener(EVENTO_DRENAR, aoPedirReenvio);
  }, [drenar]);

  return null;
}
