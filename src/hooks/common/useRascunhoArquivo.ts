import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  gravarArquivoRascunho,
  lerArquivoRascunho,
  limparArquivoRascunho,
} from "@/lib/rascunhoArquivo";

interface Opcoes {
  /** Identifica o fluxo ("importacao-entregas"); entra na chave do rascunho. */
  fluxo: string;
  /** Recebe o arquivo salvo para reprocessar. */
  aoRetomar: (arquivo: File) => void | Promise<void>;
  ativo?: boolean;
}

export interface RascunhoArquivo {
  pendente: { nome: string; salvoEm: number } | null;
  continuar: () => Promise<void>;
  comecarDeNovo: () => void;
  salvar: (arquivo: File) => Promise<void>;
  concluir: () => void;
}

/**
 * Etapa 092 do plano de UX: guarda o arquivo da importacao para a proxima
 * sessao e devolve a escolha entre retomar e recomecar (etapa 093).
 */
export function useRascunhoArquivo({
  fluxo,
  aoRetomar,
  ativo = true,
}: Opcoes): RascunhoArquivo {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [pendente, setPendente] = useState<{ nome: string; salvoEm: number } | null>(null);
  const arquivoSalvo = useRef<File | null>(null);
  const lidoPara = useRef<string | null>(null);

  useEffect(() => {
    if (!ativo) {
      lidoPara.current = null;
      return;
    }
    const alvo = `${fluxo}:${userId ?? "-"}`;
    if (lidoPara.current === alvo) return;
    lidoPara.current = alvo;
    let cancelado = false;
    void lerArquivoRascunho(fluxo, userId).then((salvo) => {
      if (cancelado || !salvo) return;
      arquivoSalvo.current = salvo.arquivo;
      setPendente({ nome: salvo.arquivo.name, salvoEm: salvo.salvoEm });
    });
    return () => {
      cancelado = true;
    };
  }, [fluxo, userId, ativo]);

  const salvar = useCallback(
    async (arquivo: File) => {
      await gravarArquivoRascunho(fluxo, userId, arquivo);
      arquivoSalvo.current = arquivo;
    },
    [fluxo, userId],
  );

  const continuar = useCallback(async () => {
    const encontrado = arquivoSalvo.current;
    setPendente(null);
    arquivoSalvo.current = null;
    if (encontrado) await aoRetomar(encontrado);
  }, [aoRetomar]);

  const comecarDeNovo = useCallback(() => {
    setPendente(null);
    arquivoSalvo.current = null;
    void limparArquivoRascunho(fluxo, userId);
  }, [fluxo, userId]);

  return {
    pendente: ativo ? pendente : null,
    continuar,
    comecarDeNovo,
    salvar,
    concluir: comecarDeNovo,
  };
}
