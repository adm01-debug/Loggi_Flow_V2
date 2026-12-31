/**
 * E590 — a mesma entrega não pode ser conciliada duas vezes.
 *
 * `ConciliacaoAutomatica` cruzava faturas importadas com entregas do sistema em
 * memória. A guarda `entregasUsadas` só valia dentro de uma rodada: rodar de
 * novo recomeçava do zero e podia apontar uma segunda fatura para uma entrega
 * que já pertencia a um item `conciliado`. Duas faturas na mesma entrega é
 * pagamento duplicado. O `autoMatch` de `useConciliacao` já filtra
 * `status = 'pendente'`; esta tela era a única que não filtrava.
 */

export const STATUS_OCUPA_ENTREGA = ["conciliado", "divergencia"] as const;

/** Ids de entrega já presos a um item conciliado ou em divergência. */
export function entregasJaUsadas(
  linhas: readonly { item_sistema_id: string | null; status: string }[],
): Set<string> {
  const usadas = new Set<string>();
  for (const linha of linhas) {
    if (!linha.item_sistema_id) continue;
    if (
      (STATUS_OCUPA_ENTREGA as readonly string[]).includes(linha.status)
    ) {
      usadas.add(linha.item_sistema_id);
    }
  }
  return usadas;
}

/**
 * E590 — qual entrega do sistema já está presa a uma fatura conciliada.
 *
 * Quando o item fica sem match só porque a entrega já foi usada, dizer "Sem
 * Match" engana o operador: ele procura um erro de importação quando o caso é
 * de fatura duplicada. Devolve o número da entrega ocupada para a tela avisar.
 */
export function entregaJaConciliadaPor(
  linhas: readonly {
    item_sistema_id: string | null;
    status: string;
    entrega_numero?: string | null;
  }[],
): Map<string, string | null> {
  const ocupadas = new Map<string, string | null>();
  for (const linha of linhas) {
    if (!linha.item_sistema_id) continue;
    if (
      (STATUS_OCUPA_ENTREGA as readonly string[]).includes(linha.status)
    ) {
      ocupadas.set(linha.item_sistema_id, linha.entrega_numero ?? null);
    }
  }
  return ocupadas;
}

export interface ItemParaConciliar {
  id: string;
  status: string;
}

/** Só item pendente entra no cruzamento; o resto já tem resultado gravado. */
export function itensPendentes<T extends ItemParaConciliar>(
  itens: readonly T[],
): T[] {
  return itens.filter((i) => i.status === "pendente");
}