import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  gravarRascunho,
  lerRascunho,
  limparRascunho,
  type Rascunho,
} from "@/lib/rascunhoFluxo";

const ATRASO_PADRAO_MS = 800;

interface Opcoes<T> {
  fluxo: string;
  /** Precisa ser estavel (useMemo no chamador), senao salva a cada render. */
  dados: T;
  /** So vale salvar/retomar rascunho com algum campo preenchido. */
  temConteudo: (dados: T) => boolean;
  aoRetomar: (dados: T) => void;
  atrasoMs?: number;
  /** Falso quando o fluxo esta editando um registro existente, nao um novo. */
  ativo?: boolean;
}

export interface RascunhoFluxo<T> {
  /** Rascunho encontrado no armazenamento, esperando decisao (etapa 093). */
  pendente: Rascunho<T> | null;
  continuar: () => void;
  comecarDeNovo: () => void;
  /** Fluxo entregue: o rascunho perde a utilidade. */
  concluir: () => void;
}

/**
 * Etapas 090, 091 e 093 do plano de UX: guarda o preenchimento do fluxo em
 * `localStorage` por usuario e devolve o rascunho para retomada explicita.
 *
 * Enquanto o rascunho esta pendente nada e gravado — senao o formulario vazio
 * do primeiro render apagaria o que o usuario digitou na sessao anterior.
 */
export function useRascunhoFluxo<T>({
  fluxo,
  dados,
  temConteudo,
  aoRetomar,
  atrasoMs = ATRASO_PADRAO_MS,
  ativo = true,
}: Opcoes<T>): RascunhoFluxo<T> {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [pendente, setPendente] = useState<Rascunho<T> | null>(null);
  const lidoPara = useRef<string | null>(null);

  // Ler uma vez por fluxo+usuario: reler a cada render reabriria o aviso ja
  // descartado. `userId` vira depois do login, entao a chave entra na comparacao.
  useEffect(() => {
    if (!ativo) {
      // Desligar zera a marca para reler ao religar (novo registro).
      lidoPara.current = null;
      return;
    }
    const alvo = `${fluxo}:${userId ?? "-"}`;
    if (lidoPara.current === alvo) return;
    lidoPara.current = alvo;
    setPendente(lerRascunho<T>(fluxo, userId));
  }, [fluxo, userId, ativo]);

  useEffect(() => {
    if (!ativo || pendente) return;
    const timer = setTimeout(() => {
      if (!temConteudo(dados)) {
        limparRascunho(fluxo, userId);
        return;
      }
      gravarRascunho(fluxo, userId, dados);
    }, atrasoMs);
    return () => clearTimeout(timer);
  }, [dados, pendente, fluxo, userId, atrasoMs, temConteudo, ativo]);

  const continuar = useCallback(() => {
    const encontrado = pendente;
    setPendente(null);
    if (encontrado) aoRetomar(encontrado.dados);
  }, [pendente, aoRetomar]);

  const comecarDeNovo = useCallback(() => {
    setPendente(null);
    limparRascunho(fluxo, userId);
  }, [fluxo, userId]);

  const concluir = useCallback(() => {
    setPendente(null);
    limparRascunho(fluxo, userId);
  }, [fluxo, userId]);

  // Desligado, o fluxo nao anuncia nem retoma rascunho: quem esta editando um
  // registro existente nao pode receber dado de um registro novo.
  return {
    pendente: ativo ? pendente : null,
    continuar,
    comecarDeNovo,
    concluir,
  };
}
