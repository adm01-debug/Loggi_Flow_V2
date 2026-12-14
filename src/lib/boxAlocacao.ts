import type { DeliveryWithRelations } from "@/hooks/logistics/useBoxManagement";

const normaliza = (v: string) => v.trim().toLowerCase();

/**
 * Acha a entrega pendente a partir do que o operador leu no coletor.
 *
 * Antes a busca era `d.id.includes(codigo)`: como o id é um UUID, um código
 * curto ("1", "a", um pedaço de qualquer etiqueta) casava com o primeiro UUID
 * que tivesse aqueles caracteres e a caixa era alocada na entrega errada.
 * Agora só casa número de entrega ou id, ambos completos.
 */
export function encontrarEntregaPendente(
  entregas: DeliveryWithRelations[],
  codigo: string,
): DeliveryWithRelations | undefined {
  const alvo = normaliza(codigo);
  if (!alvo) return undefined;
  return entregas.find(
    (d) => normaliza(d.numero_entrega) === alvo || normaliza(d.id) === alvo,
  );
}
