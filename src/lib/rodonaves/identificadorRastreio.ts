/**
 * Etapa 053 — guardar o identificador de rastreio que funcionou.
 *
 * A RTE aceita chave da NF-e, protocolo da cotacao, CT-e e numero da NF. Quando
 * o rastreio so responde depois de tentar um identificador especifico, a
 * proxima consulta do mesmo pedido comeca por ele — sem repetir a cadeia
 * inteira. Guardado por pedido no navegador: nao e dado de negocio, e a
 * memoria de qual chave a transportadora reconheceu.
 */

const CHAVE = "loggi:rodonaves:identificador-rastreio";
const LIMITE = 50;

export type TipoIdentificadorRastreio =
  | "invoiceKey"
  | "protocolNumber"
  | "cTeNumber"
  | "nfNumero";

export interface IdentificadorRastreioUsado {
  readonly tipo: TipoIdentificadorRastreio;
  readonly rotulo: string;
  readonly final?: string;
  readonly tentativas?: number;
}

export interface PedidoDeRastreio {
  readonly nfNumero?: string;
  readonly invoiceKey?: string;
  readonly protocolNumber?: string;
}

/**
 * Chave do pedido para a memoria. A chave da NF-e e a mais estavel; o numero da
 * NF so serve quando for a unica informacao, e dois pedidos com o mesmo numero
 * em meses diferentes acabam dividindo a memoria — aceitavel, porque o campo
 * so sugere a ordem de tentativa.
 */
export function chaveDoPedido(params: PedidoDeRastreio): string | null {
  const candidatos = [params.invoiceKey, params.protocolNumber, params.nfNumero];
  for (const bruto of candidatos) {
    const valor = bruto?.trim();
    if (valor) return valor;
  }
  return null;
}

function lerMapa(): Record<string, IdentificadorRastreioUsado> {
  if (typeof localStorage === "undefined") return {};
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return {};
    const mapa = JSON.parse(bruto) as unknown;
    return mapa && typeof mapa === "object"
      ? (mapa as Record<string, IdentificadorRastreioUsado>)
      : {};
  } catch {
    return {};
  }
}

/** Registra qual identificador trouxe os eventos para este pedido. */
export function lembrarIdentificadorUsado(
  params: PedidoDeRastreio,
  usado: IdentificadorRastreioUsado | null | undefined,
): void {
  if (typeof localStorage === "undefined") return;
  const pedido = chaveDoPedido(params);
  if (!pedido || !usado?.tipo) return;
  const mapa = lerMapa();
  delete mapa[pedido];
  mapa[pedido] = usado;
  const chaves = Object.keys(mapa);
  for (const antiga of chaves.slice(0, Math.max(0, chaves.length - LIMITE))) {
    delete mapa[antiga];
  }
  try {
    localStorage.setItem(CHAVE, JSON.stringify(mapa));
  } catch {
    // sem espaco/quota: a memoria e conveniencia, nao regra de negocio
  }
}

/** Identificador que ja funcionou para o pedido, se houver. */
export function identificadorLembrado(
  params: PedidoDeRastreio,
): IdentificadorRastreioUsado | null {
  const pedido = chaveDoPedido(params);
  if (!pedido) return null;
  return lerMapa()[pedido] ?? null;
}

/** Limpa a memoria (teste e troca de usuario). */
export function esquecerIdentificadores(): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    // idem acima
  }
}