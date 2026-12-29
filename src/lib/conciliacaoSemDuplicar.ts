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