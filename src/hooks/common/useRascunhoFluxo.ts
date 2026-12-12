import { useCallback, useMemo, useState } from "react";

/**
 * Rascunho de fluxo em tres etapas (etapas 090-093 do plano de UX).
 *
 * Guarda o que o operador digitou em `localStorage`, por usuario e com validade,
 * porque `sessionStorage` morre quando a aba fecha — e e justamente esse caso
 * ("fechei sem terminar") que o rascunho precisa cobrir. A retomada nunca e
 * silenciosa: quem decide entre continuar e comecar de novo e a tela, com o
 * rascunho em maos.
 */
const PREFIXO = "logiflow:rascunho:";
const VALIDADE_PADRAO_DIAS = 7;
const DIA_MS = 24 * 60 * 60 * 1000;

export interface RascunhoSalvo<T> {
  dados: T;
  atualizadoEm: string;
}

function chaveDe(chave: string, usuarioId?: string | null): string {
  return `${PREFIXO}${chave}:${usuarioId ?? "anonimo"}`;
}

export function lerRascunho<T>(
  chave: string,
  usuarioId?: string | null,
  validadeDias: number = VALIDADE_PADRAO_DIAS,
): RascunhoSalvo<T> | null {
  try {
    const bruto = localStorage.getItem(chaveDe(chave, usuarioId));
    if (!bruto) return null;
    const salvo = JSON.parse(bruto) as RascunhoSalvo<T>;
    const quando = Date.parse(salvo?.atualizadoEm ?? "");
    if (!Number.isFinite(quando) || Date.now() - quando > validadeDias * DIA_MS) {
      localStorage.removeItem(chaveDe(chave, usuarioId));
      return null;
    }
    return salvo;
  } catch {
    return null;
  }
}

export function salvarRascunho<T>(
  chave: string,
  usuarioId: string | null | undefined,
  dados: T,
): void {
  try {
    localStorage.setItem(
      chaveDe(chave, usuarioId),
      JSON.stringify({ dados, atualizadoEm: new Date().toISOString() }),
    );
  } catch {
    // Sem espaco ou bloqueado: o fluxo continua, so nao sobrevive ao fechamento.
  }
}

export function descartarRascunho(
  chave: string,
  usuarioId?: string | null,
): void {
  try {
    localStorage.removeItem(chaveDe(chave, usuarioId));
  } catch {
    // idem
  }
}

/** Chamado no logout: nenhum rascunho de um usuario sobrevive para o proximo. */
export function limparRascunhosDeFluxo(): void {
  try {
    for (const chave of Object.keys(localStorage)) {
      if (chave.startsWith(PREFIXO)) localStorage.removeItem(chave);
    }
  } catch {
    // idem
  }
}

export function useRascunhoFluxo<T>({
  chave,
  usuarioId,
  validadeDias = VALIDADE_PADRAO_DIAS,
}: {
  chave: string;
  usuarioId?: string | null;
  validadeDias?: number;
}) {
  const [decidido, setDecidido] = useState(false);
  // `versao` forca reler o armazenamento depois de salvar/descartar: o estado
  // vem da leitura, nao de um setState dentro de efeito.
  const [versao, setVersao] = useState(0);
  const pendente = useMemo(
    () => lerRascunho<T>(chave, usuarioId, validadeDias),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chave, usuarioId, validadeDias, versao],
  );

  const salvar = useCallback(
    (dados: T) => salvarRascunho(chave, usuarioId, dados),
    [chave, usuarioId],
  );

  const descartar = useCallback(() => {
    descartarRascunho(chave, usuarioId);
    setVersao((v) => v + 1);
  }, [chave, usuarioId]);

  const continuar = useCallback(() => setDecidido(true), []);

  const comecarDeNovo = useCallback(() => {
    descartar();
    setDecidido(true);
  }, [descartar]);

  return {
    /** Rascunho aguardando a escolha do operador; `null` depois da escolha. */
    pendente: decidido ? null : pendente,
    decidido,
    salvar,
    descartar,
    continuar,
    comecarDeNovo,
  };
}