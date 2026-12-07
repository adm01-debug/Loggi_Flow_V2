/**
 * Mapeamento de campos do Bitrix24 (`bitrix_sync_config.field_mapping`, jsonb).
 *
 * A edge function `bitrix24-integration` le deste objeto o `owner_id` (dono do
 * card/atividade), o `responsible_id` e o `application_token` do webhook de
 * entrada (ver `lerConfigOperacional`). Sem `owner_id` os alertas criticos
 * ficam presos na fila com `bitrix_owner_id_not_configured`.
 */

export type FieldMapping = Record<string, unknown>;

export interface CampoConhecido {
  chave: string;
  rotulo: string;
  descricao: string;
  numerico: boolean;
  sigiloso: boolean;
}

export const CAMPOS_CONHECIDOS: readonly CampoConhecido[] = [
  {
    chave: "owner_id",
    rotulo: "Dono no CRM (owner_id)",
    descricao: "ID do usuário do Bitrix24 que passa a ser dono dos alertas.",
    numerico: true,
    sigiloso: false,
  },
  {
    chave: "responsible_id",
    rotulo: "Responsável (responsible_id)",
    descricao: "ID do usuário responsável pela atividade; sem ele vale o dono.",
    numerico: true,
    sigiloso: false,
  },
  {
    chave: "application_token",
    rotulo: "Token do webhook de entrada (application_token)",
    descricao: "Valida a assinatura dos eventos que o Bitrix24 envia.",
    numerico: false,
    sigiloso: true,
  },
];

export function campoConhecido(chave: string): CampoConhecido | undefined {
  return CAMPOS_CONHECIDOS.find((c) => c.chave === chave);
}

/** Normaliza o que veio do banco: só objeto simples vira mapeamento. */
export function lerFieldMapping(valor: unknown): FieldMapping {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return {};
  return { ...(valor as FieldMapping) };
}

const CHAVE_VALIDA = /^[A-Za-z0-9_.-]{1,64}$/;

/**
 * Valida chave e valor digitados. Campo numérico vira `number` (a edge só aceita
 * número positivo; texto "12" seria ignorado). Devolve a mensagem de erro em PT-BR
 * ou o valor pronto para gravar.
 */
export function validarEntrada(
  chave: string,
  texto: string,
): { erro: string } | { valor: unknown } {
  const k = chave.trim();
  const v = texto.trim();
  if (!CHAVE_VALIDA.test(k)) {
    return {
      erro: "Chave inválida: use letras, números, ponto, hífen ou sublinhado (até 64).",
    };
  }
  if (!v) return { erro: "Informe o valor do campo." };
  if (campoConhecido(k)?.numerico) {
    const n = Number(v);
    if (!Number.isInteger(n) || n <= 0) {
      return { erro: "Informe um ID numérico maior que zero." };
    }
    return { valor: n };
  }
  return { valor: v };
}

/** Exibição: valores sigilosos aparecem mascarados na lista. */
export function exibirValor(chave: string, valor: unknown): string {
  const texto = typeof valor === "string" ? valor : JSON.stringify(valor);
  if (campoConhecido(chave)?.sigiloso) {
    return texto.length <= 4 ? "••••" : `••••${texto.slice(-4)}`;
  }
  return texto;
}

/** Devolve cópia com a chave gravada (cria ou edita). */
export function comCampo(
  mapa: FieldMapping,
  chave: string,
  valor: unknown,
): FieldMapping {
  return { ...mapa, [chave]: valor };
}

/** Devolve cópia sem a chave. */
export function semCampo(mapa: FieldMapping, chave: string): FieldMapping {
  const resto = { ...mapa };
  delete resto[chave];
  return resto;
}
