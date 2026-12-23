/**
 * Etapa 123/124 do PLANO_UX_NAVEGACAO_200_ETAPAS: a fila de operacoes feitas
 * sem conexao vivia dentro de um hook (`useOfflineSync`) sem leitor — o aviso
 * de offline nao sabia dizer o que estava esperando. Aqui ficam o formato, o
 * armazenamento e a leitura, para o aviso e a tela de pendencias mostrarem a
 * mesma verdade, inclusive entre abas.
 */

export interface OperacaoPendente {
  id: string;
  type: "create" | "update" | "delete";
  entity: string;
  data: unknown;
  timestamp: number;
  /**
   * Travamento otimista opcional: coluna e valor que a linha precisa ainda ter
   * no servidor para a operacao valer. A conferencia de coleta e calculada
   * contra o manifesto que a tela leu; sem esta guarda, o reenvio gravaria por
   * cima de manifesto alterado enquanto o aparelho estava sem sinal.
   */
  guarda?: { coluna: string; valor: string | number };
}

export const CHAVE_FILA = "pendingOperations";

const MUDOU = "loggi:fila-pendencias:atualizada";

export function lerFila(): OperacaoPendente[] {
  if (typeof window === "undefined") return [];
  const bruto = localStorage.getItem(CHAVE_FILA);
  if (!bruto) return [];
  try {
    const dados = JSON.parse(bruto);
    return Array.isArray(dados) ? (dados as OperacaoPendente[]) : [];
  } catch {
    localStorage.removeItem(CHAVE_FILA);
    return [];
  }
}

export function gravarFila(operacoes: OperacaoPendente[]) {
  localStorage.setItem(CHAVE_FILA, JSON.stringify(operacoes));
  // Avisa as outras abas e os componentes da mesma aba.
  window.dispatchEvent(new Event(MUDOU));
}

/** Remove uma operacao pelo id (usado ao reenviar ou descartar). */
export function removerDaFila(id: string): OperacaoPendente[] {
  const restantes = lerFila().filter((op) => op.id !== id);
  gravarFila(restantes);
  return restantes;
}

/** Assina mudancas da fila (mesma aba e outras abas). Devolve o cancelamento. */
export function assinarFila(ouvinte: () => void): () => void {
  const aoMudarEmOutraAba = (e: StorageEvent) => {
    if (e.key === CHAVE_FILA) ouvinte();
  };
  window.addEventListener(MUDOU, ouvinte);
  window.addEventListener("storage", aoMudarEmOutraAba);
  return () => {
    window.removeEventListener(MUDOU, ouvinte);
    window.removeEventListener("storage", aoMudarEmOutraAba);
  };
}

/**
 * Guarda uma operacao feita sem conexao. Ate aqui a fila so tinha leitor
 * (aviso e tela de pendencias): nada era gravado nela, entao a promessa de
 * "salvar fica em fila" nao acontecia. Devolve o id da operacao.
 */
export function enfileirar(
  type: OperacaoPendente["type"],
  entity: string,
  data: unknown,
  guarda?: OperacaoPendente["guarda"],
): string {
  const operacao: OperacaoPendente = {
    id:
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    type,
    entity,
    data,
    timestamp: Date.now(),
    ...(guarda ? { guarda } : {}),
  };
  gravarFila([...lerFila(), operacao]);
  return operacao.id;
}

/** Texto curto do que a operacao faz, para a tela de pendencias. */
export function descreverOperacao(op: OperacaoPendente): string {
  const acoes = { create: "Criar", update: "Alterar", delete: "Excluir" };
  const acao = acoes[op.type];
  const entidade = op.entity.charAt(0).toUpperCase() + op.entity.slice(1);
  return `${acao} ${entidade}`;
}
