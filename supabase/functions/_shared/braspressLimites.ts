/**
 * Limite de peso por modal da Braspress — etapa 025 do
 * PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS (achado B11).
 *
 * A doc oficial declara 500 kg para o aéreo e não declara limite para o
 * rodoviário. Até a etapa 015 (limites por transportadora no banco) existir, o
 * valor vem de `BRASPRESS_PESO_MAX_AEREO_KG`, com 500 kg de padrão: o pedido
 * que não cabe no modal é recusado aqui, antes de gastar a chamada, com a
 * mensagem em português que o operador entende — em vez da recusa genérica da
 * API, que chegaria depois de uma cotação que nunca poderia existir.
 */

/** Peso máximo do modal aéreo declarado pela doc (§ Cotação). */
export const LIMITE_PESO_AEREO_PADRAO_KG = 500;

/** Lê o teto do ambiente; valor ausente, vazio ou inválido usa o padrão. */
export function lerLimitePesoAereoKg(bruto?: string | number | null): number {
  if (bruto === undefined || bruto === null || bruto === "") {
    return LIMITE_PESO_AEREO_PADRAO_KG;
  }
  const valor =
    typeof bruto === "number" ? bruto : Number(String(bruto).replace(",", "."));
  return Number.isFinite(valor) && valor > 0 ? valor : LIMITE_PESO_AEREO_PADRAO_KG;
}

/** `A` é o código do modal aéreo; aceita o nome escrito por extenso também. */
export function ehModalAereo(modal: unknown): boolean {
  if (typeof modal !== "string") return false;
  const texto = modal.trim().toUpperCase();
  return texto === "A" || texto === "AEREO" || texto === "AÉREO";
}

function quilos(valor: number): string {
  return valor.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

/**
 * Mensagem de recusa quando o peso passa do teto do modal, ou `null` quando o
 * pedido pode seguir. Peso ausente ou não numérico não é assunto desta etapa:
 * quem valida obrigatoriedade e formato é o restante do corpo da cotação.
 */
export function validarPesoPorModal(args: {
  modal?: unknown;
  pesoKg: unknown;
  limiteAereoKg: number;
}): string | null {
  if (!ehModalAereo(args.modal)) return null;
  const peso = typeof args.pesoKg === "number" ? args.pesoKg : Number(args.pesoKg);
  if (!Number.isFinite(peso) || peso <= 0) return null;
  if (peso <= args.limiteAereoKg) return null;
  return `modal aéreo da Braspress aceita até ${quilos(args.limiteAereoKg)} kg e o pedido tem ${quilos(peso)} kg — cote no modal rodoviário`;
}
