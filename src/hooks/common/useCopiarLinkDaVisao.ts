import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/**
 * Etapa 185 do plano de UX: o estado da visao vive na URL desde as etapas
 * 171-176 (filtro, busca, pagina, ordenacao, aba, periodo). Copiar o link
 * entrega exatamente isso para quem recebe.
 */
export function montarLinkDaVisao(origem: string, caminhoComBusca: string): string {
  let base = origem;
  while (base.endsWith("/")) base = base.slice(0, -1);
  const caminho = caminhoComBusca.startsWith("/") ? caminhoComBusca : `/${caminhoComBusca}`;
  return `${base}${caminho}`;
}

export function useCopiarLinkDaVisao() {
  const [copiado, setCopiado] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copiar = useCallback(async () => {
    const link = montarLinkDaVisao(
      window.location.origin,
      `${window.location.pathname}${window.location.search}`,
    );
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      toast.success("Link copiado", {
        description: "Abre esta visão com os filtros aplicados.",
      });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopiado(false), 2000);
      return link;
    } catch {
      // Sem permissao de area de transferencia (navegador antigo, iframe): o
      // link aparece no aviso para a pessoa copiar a mao.
      toast.error("Não foi possível copiar o link", { description: link });
      return null;
    }
  }, []);

  return { copiar, copiado };
}
