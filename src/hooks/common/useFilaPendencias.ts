import { useCallback, useEffect, useState } from "react";
import {
  assinarFila,
  lerFila,
  removerDaFila,
  type OperacaoPendente,
} from "@/lib/filaPendencias";

/**
 * Etapa 123/124: leitura reativa da fila de operacoes sem conexao. O aviso de
 * offline e a tela de pendencias usam o mesmo hook, entao nunca discordam.
 */
export function useFilaPendencias() {
  const [operacoes, setOperacoes] = useState<OperacaoPendente[]>(() => lerFila());

  useEffect(() => {
    const recarregar = () => setOperacoes(lerFila());
    recarregar();
    return assinarFila(recarregar);
  }, []);

  const descartar = useCallback((id: string) => {
    setOperacoes(removerDaFila(id));
  }, []);

  return { operacoes, total: operacoes.length, descartar };
}
