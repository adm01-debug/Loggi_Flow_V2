import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

/** Aba escondida por menos que isso volta como estava (troca rapida de aba). */
export const MINIMO_OCULTO_MS = 30_000;

/**
 * Etapa 180 do plano de UX: aba esquecida aberta nao mostra dado velho.
 *
 * O cliente global do app desliga `refetchOnWindowFocus` de proposito (o
 * roteador remonta paineis e a revalidacao a cada clique custava requisicao),
 * e com isso uma aba parada por horas continuava com a fila e o rastreio do
 * momento em que foi deixada.
 *
 * Ao voltar, revalida apenas o que esta na tela e ja passou do prazo
 * (`type: "active", stale: true`) — nao recarrega o app nem consulta o que o
 * usuario nao esta vendo.
 */
export function useRevalidarAoVoltarParaAba(
  minimoOcultoMs: number = MINIMO_OCULTO_MS,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (typeof document === "undefined") return;

    let ocultoDesde: number | null = null;

    const aoMudarVisibilidade = () => {
      if (document.visibilityState === "hidden") {
        ocultoDesde = Date.now();
        return;
      }
      if (ocultoDesde === null) return;
      const ocultoMs = Date.now() - ocultoDesde;
      ocultoDesde = null;
      if (ocultoMs < minimoOcultoMs) return;
      void queryClient.refetchQueries({ type: "active", stale: true });
    };

    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    return () =>
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
  }, [queryClient, minimoOcultoMs]);
}

export default useRevalidarAoVoltarParaAba;
