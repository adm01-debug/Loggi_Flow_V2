import { VALIDADE_RASCUNHO_MS } from "@/lib/rascunhoFluxo";

/**
 * Etapa 092 do plano de UX: o arquivo escolhido na importacao sobrevive ao
 * fechamento da aba. Nao cabe em localStorage (limite de ~5MB e so texto), por
 * isso IndexedDB — File e Blob sao clonaveis por estrutura e voltam inteiros.
 */
const NOME_BANCO = "loggi-flow-rascunhos";
const LOJA = "arquivos";

export interface ArquivoRascunho {
  arquivo: File;
  salvoEm: number;
}

export function chaveDoArquivo(fluxo: string, userId?: string | null): string {
  return `${fluxo}:${userId ?? "-"}`;
}

function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open(NOME_BANCO, 1);
    pedido.onupgradeneeded = () => {
      const banco = pedido.result;
      if (!banco.objectStoreNames.contains(LOJA)) banco.createObjectStore(LOJA);
    };
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

/**
 * Toda falha de armazenamento vira `null`: sem IndexedDB (navegador antigo,
 * modo privado, teste) a importacao continua funcionando, so sem rascunho.
 */
async function comLoja<T>(
  modo: IDBTransactionMode,
  acao: (loja: IDBObjectStore) => IDBRequest,
): Promise<T | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    const banco = await abrirBanco();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = banco.transaction(LOJA, modo);
      const pedido = acao(tx.objectStore(LOJA));
      pedido.onsuccess = () => resolve(pedido.result as T);
      pedido.onerror = () => reject(pedido.error);
      tx.oncomplete = () => banco.close();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return null;
  }
}

export async function gravarArquivoRascunho(
  fluxo: string,
  userId: string | null | undefined,
  arquivo: File,
  agora: number = Date.now(),
): Promise<boolean> {
  const salvo: ArquivoRascunho = { arquivo, salvoEm: agora };
  const feito = await comLoja<IDBValidKey>("readwrite", (loja) =>
    loja.put(salvo, chaveDoArquivo(fluxo, userId)),
  );
  return feito !== null;
}

export async function lerArquivoRascunho(
  fluxo: string,
  userId?: string | null,
  agora: number = Date.now(),
): Promise<ArquivoRascunho | null> {
  const chave = chaveDoArquivo(fluxo, userId);
  const salvo = await comLoja<ArquivoRascunho | undefined>("readonly", (loja) =>
    loja.get(chave),
  );
  if (!salvo || !(salvo.arquivo instanceof File)) return null;
  if (agora - salvo.salvoEm > VALIDADE_RASCUNHO_MS) {
    await limparArquivoRascunho(fluxo, userId);
    return null;
  }
  return salvo;
}

export async function limparArquivoRascunho(
  fluxo: string,
  userId?: string | null,
): Promise<void> {
  await comLoja("readwrite", (loja) => loja.delete(chaveDoArquivo(fluxo, userId)));
}

/** Logout: nada de arquivo de um usuario ficar no aparelho para o proximo. */
export async function limparTodosOsArquivosRascunho(): Promise<void> {
  await comLoja("readwrite", (loja) => loja.clear());
}
