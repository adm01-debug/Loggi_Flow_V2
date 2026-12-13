/**
 * Etapa 015 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS: configuração de
 * cotação por transportadora lida do banco (`transportadoras`), em vez de
 * constante de código ou variável de ambiente por transportadora.
 *
 * O banco manda; o ambiente continua valendo como sobreposição de emergência
 * quando a linha não traz o valor, quando a coluna ainda não existe ou quando a
 * leitura do banco falha — assim o gateway nunca fica pior do que era antes da
 * migration entrar.
 *
 * Puro de propósito (sem `Deno`, sem cliente Supabase): o vitest importa direto.
 */

export interface ConfigTransportadoraCotacao {
  /** `transportadoras.codigo_integracao` — casa a linha com o slug do gateway. */
  codigoIntegracao: string | null;
  /** Modal usado quando o pedido não informa um. */
  modalPadrao: string | null;
  /** `1` CIF, `2` FOB, `3` consignado; usado quando o pedido não informa. */
  tipoFretePadrao: number | null;
  /** Peso máximo por modal em kg; a chave é o modal em minúsculas. */
  limitePesoModal: Record<string, number>;
}

export const CONFIG_TRANSPORTADORA_VAZIA: ConfigTransportadoraCotacao = {
  codigoIntegracao: null,
  modalPadrao: null,
  tipoFretePadrao: null,
  limitePesoModal: {},
};

function textoOuNulo(bruto: unknown): string | null {
  if (typeof bruto !== "string") return null;
  const limpo = bruto.trim();
  return limpo === "" ? null : limpo;
}

function numeroPositivo(bruto: unknown): number | null {
  if (bruto === null || bruto === undefined || bruto === "") return null;
  const valor =
    typeof bruto === "number" ? bruto : Number(String(bruto).replace(",", "."));
  return Number.isFinite(valor) && valor > 0 ? valor : null;
}

/**
 * Converte uma linha de `transportadoras` (ou `null`, quando não há linha para
 * a transportadora) na configuração usada pela cotação. Valores inválidos viram
 * `null`/vazio em vez de estourar: configuração errada no banco não pode
 * derrubar a cotação.
 */
export function normalizarConfigTransportadora(
  linha: unknown,
): ConfigTransportadoraCotacao {
  if (!linha || typeof linha !== "object") return CONFIG_TRANSPORTADORA_VAZIA;
  const cru = linha as Record<string, unknown>;
  const limitePesoModal: Record<string, number> = {};
  const limites = cru.limite_peso_modal;
  if (limites && typeof limites === "object") {
    for (const [modal, valor] of Object.entries(
      limites as Record<string, unknown>,
    )) {
      const kg = numeroPositivo(valor);
      if (kg !== null) limitePesoModal[modal.trim().toLowerCase()] = kg;
    }
  }
  const tipoFrete = Number(cru.tipo_frete_padrao);
  return {
    codigoIntegracao: textoOuNulo(cru.codigo_integracao),
    modalPadrao: textoOuNulo(cru.modal_padrao),
    tipoFretePadrao: [1, 2, 3].includes(tipoFrete) ? tipoFrete : null,
    limitePesoModal,
  };
}

/** Teto de peso daquele modal: banco primeiro, ambiente depois, senão o padrão. */
export function limitePesoDoModal(
  config: ConfigTransportadoraCotacao | null | undefined,
  modal: unknown,
  limiteDoAmbienteKg: number,
): number {
  const chave = typeof modal === "string" ? modal.trim().toLowerCase() : "";
  const doBanco = chave ? config?.limitePesoModal[chave] : undefined;
  return doBanco !== undefined && doBanco > 0 ? doBanco : limiteDoAmbienteKg;
}
