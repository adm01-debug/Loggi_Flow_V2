import { useCallback, useEffect, useState } from "react";

/** Quanto tempo a linha alterada continua destacada na lista. */
export const DESTAQUE_MS = 2600;

/**
 * Etapa 117: depois de salvar, a linha alterada fica destacada por alguns
 * segundos na lista (em vez de so um aviso que passa). O destaque se apaga
 * sozinho e some se outro registro for salvo por cima.
 */
export function useDestaqueAlterado(tempoMs = DESTAQUE_MS) {
  const [destacadoId, setDestacadoId] = useState<string | null>(null);

  const destacar = useCallback((id: string) => setDestacadoId(id), []);

  useEffect(() => {
    if (!destacadoId) return undefined;
    const timer = setTimeout(() => setDestacadoId(null), tempoMs);
    return () => clearTimeout(timer);
  }, [destacadoId, tempoMs]);

  return { destacadoId, destacar };
}
