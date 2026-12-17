/**
 * Etapas 090-093 do PLANO_UX_NAVEGACAO_200_ETAPAS: rascunho de fluxo.
 *
 * O que estava digitado numa cotacao, numa coleta ou numa importacao sumia ao
 * fechar a aba. Aqui o rascunho fica em `localStorage`, por usuario, com
 * validade, e so volta ao fluxo por escolha explicita ("continuar de onde
 * parei") — nunca restaurando sozinho (etapa 093).
 *
 * `sessionStorage` nao serve: morre junto com a aba (etapa 090). O rascunho e
 * conveniencia, nunca fonte de verdade: falha de armazenamento nao pode quebrar
 * o fluxo.
 */

const PREFIXO = "rascunho";

/** Depois disto o rascunho e velho demais para servir de retomada. */
export const VALIDADE_RASCUNHO_MS = 7 * 24 * 60 * 60 * 1000;

export interface Rascunho<T> {
  dados: T;
  salvoEm: number;
}

export function chaveDoRascunho(
  fluxo: string,
  userId?: string | null,
): string {
  return userId ? `${PREFIXO}:${fluxo}:${userId}` : `${PREFIXO}:${fluxo}`;
}

function armazenamento(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    // Armazenamento bloqueado pelo navegador: o fluxo segue sem rascunho.
    return null;
  }
}

export function lerRascunho<T>(
  fluxo: string,
  userId?: string | null,
  agora: number = Date.now(),
): Rascunho<T> | null {
  const store = armazenamento();
  if (!store) return null;
  const chave = chaveDoRascunho(fluxo, userId);
  try {
    const bruto = store.getItem(chave);
    if (!bruto) return null;
    const lido = JSON.parse(bruto) as Partial<Rascunho<T>> | null;
    if (
      !lido ||
      typeof lido.salvoEm !== "number" ||
      !Object.prototype.hasOwnProperty.call(lido, "dados")
    ) {
      store.removeItem(chave);
      return null;
    }
    if (agora - lido.salvoEm > VALIDADE_RASCUNHO_MS) {
      store.removeItem(chave);
      return null;
    }
    return { dados: lido.dados as T, salvoEm: lido.salvoEm };
  } catch {
    store.removeItem(chave);
    return null;
  }
}

export function gravarRascunho<T>(
  fluxo: string,
  userId: string | null | undefined,
  dados: T,
  agora: number = Date.now(),
): void {
  const store = armazenamento();
  if (!store) return;
  try {
    store.setItem(
      chaveDoRascunho(fluxo, userId),
      JSON.stringify({ dados, salvoEm: agora }),
    );
  } catch {
    // Cota cheia ou modo privado: o rascunho e conveniencia.
  }
}

export function limparRascunho(
  fluxo: string,
  userId?: string | null,
): void {
  const store = armazenamento();
  if (!store) return;
  try {
    store.removeItem(chaveDoRascunho(fluxo, userId));
  } catch {
    // nada a fazer: sem rascunho o fluxo continua funcionando
  }
}

/** Chamado no signOut: rascunho de um usuario nunca fica para o proximo. */
export function limparTodosOsRascunhos(): void {
  const store = armazenamento();
  if (!store) return;
  try {
    const chaves: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const chave = store.key(i);
      if (chave && chave.startsWith(`${PREFIXO}:`)) chaves.push(chave);
    }
    chaves.forEach((chave) => store.removeItem(chave));
  } catch {
    // idem
  }
}
