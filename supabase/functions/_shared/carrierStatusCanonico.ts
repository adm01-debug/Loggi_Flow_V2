/**
 * Fase canônica única do ciclo de vida de um frete — etapa 028 do plano de transportadoras.
 *
 * Cada transportadora tem o próprio vocabulário de status e cada uma chega por um
 * caminho diferente: a Rodonaves expõe fases de evento (RTE), a Lalamove usa códigos em
 * caixa alta, o Melhor Envio usa o status da etiqueta. Enquanto esse vocabulário vazava
 * para as telas, o mesmo frete aparecia em colunas diferentes conforme quem respondia.
 *
 * Este módulo é a tradução única: status bruto entra, fase canônica sai, e a fase vira o
 * enum `entrega_status` do banco. Sem `Deno.*` de propósito — o vitest importa direto.
 */
import type { CarrierSlug } from "./carrierAdapter.ts";
import type { RTEExceptionCategory, RTEPhase } from "./rodonaves-events.ts";

/** As doze fases do plano (etapa 028), na ordem em que o frete anda. */
export const FASES_CANONICAS = [
  "cotado",
  "coleta_agendada",
  "coletado",
  "transferencia",
  "distribuicao",
  "no_destino",
  "em_rota",
  "entregue",
  "ocorrencia",
  "devolvido",
  "extraviado",
  "cancelado",
] as const;

export type FaseCanonica = (typeof FASES_CANONICAS)[number];

/** Rótulo legível por fase — o mesmo texto em qualquer transportadora. */
export const FASE_LABELS: Readonly<Record<FaseCanonica, string>> = {
  cotado: "Cotado",
  coleta_agendada: "Coleta agendada",
  coletado: "Coletado pela transportadora",
  transferencia: "Em transferência",
  distribuicao: "Em distribuição",
  no_destino: "Na unidade de destino",
  em_rota: "Em rota de entrega",
  entregue: "Entregue",
  ocorrencia: "Ocorrência",
  devolvido: "Devolvido ao remetente",
  extraviado: "Extraviado",
  cancelado: "Cancelado",
};

/** Fases que encerram o frete: não voltam a andar. */
export const FASES_FINAIS: readonly FaseCanonica[] = [
  "entregue",
  "devolvido",
  "extraviado",
  "cancelado",
];

export function ehFaseFinal(fase: FaseCanonica | null): boolean {
  return fase !== null && FASES_FINAIS.includes(fase);
}

/** Valores do enum `entrega_status` (banco) usados pelo rastreio. */
export type EntregaStatusGravavel =
  | "aguardando_producao"
  | "pronto_despacho"
  | "cotacao_frete"
  | "nf_emitida"
  | "despachado"
  | "em_transito"
  | "saiu_entrega"
  | "entregue"
  | "ocorrencia"
  | "finalizado";

/**
 * Fase canônica -> enum `entrega_status`.
 *
 * A coluna da direita reproduz exatamente o que o rastreio já grava hoje
 * (`statusDoEvento` em `rodonaves-tracking.ts`): `coletado` cai em `em_transito`, não em
 * `despachado`. Mudar isso mexeria no histórico de entregas em andamento, então a tabela
 * é ancorada no comportamento atual e o contrato abaixo é provado contra ele.
 *
 * O enum não tem valor próprio para devolução nem para extravio: as três fases de
 * problema caem em `ocorrencia` (que é o que o banco já faz), e `cancelado` fecha em
 * `finalizado`.
 */
export const ENTREGA_STATUS_POR_FASE: Readonly<
  Record<FaseCanonica, EntregaStatusGravavel>
> = {
  cotado: "cotacao_frete",
  coleta_agendada: "pronto_despacho",
  coletado: "em_transito",
  transferencia: "em_transito",
  distribuicao: "em_transito",
  no_destino: "em_transito",
  em_rota: "saiu_entrega",
  entregue: "entregue",
  ocorrencia: "ocorrencia",
  devolvido: "ocorrencia",
  extraviado: "ocorrencia",
  cancelado: "finalizado",
};

/**
 * Caminho de volta, para ler a coluna `entregas.status` e pintar o kanban na fase
 * canônica. `aguardando_producao` e `nf_emitida` acontecem antes do frete existir, então
 * não têm fase de rastreio.
 */
export const FASE_POR_ENTREGA_STATUS: Readonly<
  Record<EntregaStatusGravavel, FaseCanonica | null>
> = {
  aguardando_producao: null,
  pronto_despacho: "coleta_agendada",
  cotacao_frete: "cotado",
  nf_emitida: null,
  despachado: "coletado",
  em_transito: "transferencia",
  saiu_entrega: "em_rota",
  entregue: "entregue",
  ocorrencia: "ocorrencia",
  finalizado: "cancelado",
};

/** Status do enum escrito no banco -> fase canônica (ou null se não é fase de rastreio). */
export function faseDeEntregaStatus(
  status: string | null | undefined,
): FaseCanonica | null {
  const chave = normalizar(status);
  if (!chave) return null;
  const gravado = (Object.keys(FASE_POR_ENTREGA_STATUS) as EntregaStatusGravavel[])
    .find((valor) => normalizar(valor) === chave);
  return gravado === undefined ? null : FASE_POR_ENTREGA_STATUS[gravado];
}

/** Minúsculas, sem acento, sem `_`/`-` e com espaço simples. */
function normalizar(bruto: string | null | undefined): string {
  return (bruto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_\-/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Fase do evento RTE da Rodonaves -> fase canônica. A exceção vence a fase: um evento
 * de transferência com avaria é ocorrência, não transferência; extravio e devolução
 * desviam o frete para as fases próprias.
 */
export function faseDeEventoRodonaves(
  fase: RTEPhase,
  excecao: RTEExceptionCategory | null,
): FaseCanonica | null {
  if (excecao === "extravio") return "extraviado";
  if (excecao === "devolucao") return "devolvido";
  if (excecao !== null) return "ocorrencia";
  switch (fase) {
    case "coletado":
      return "coletado";
    case "transferencia":
      return "transferencia";
    case "distribuicao":
      return "distribuicao";
    case "no_destino":
      return "no_destino";
    case "em_rota":
      return "em_rota";
    case "entregue":
      return "entregue";
    default:
      return null;
  }
}

/** Vocabulário da Lalamove: status do pedido (`lalamove-api`/`lalamove-tracking`). */
const VOCABULARIO_LALAMOVE: Readonly<Record<string, FaseCanonica>> = {
  assigned: "coleta_agendada",
  "on going": "coletado",
  "picked up": "coletado",
  completed: "entregue",
  cancelled: "cancelado",
  canceled: "cancelado",
  rejected: "ocorrencia",
  expired: "cancelado",
};

/** Vocabulário do Melhor Envio: status da etiqueta. */
const VOCABULARIO_MELHOR_ENVIO: Readonly<Record<string, FaseCanonica>> = {
  pending: "cotado",
  released: "coleta_agendada",
  posted: "coletado",
  "picked up": "coletado",
  "in transit": "transferencia",
  "out for delivery": "em_rota",
  delivered: "entregue",
  "delivery failed": "ocorrencia",
  paused: "ocorrencia",
  canceled: "cancelado",
  cancelled: "cancelado",
  withdrawn: "devolvido",
};

/**
 * Vocabulário da Braspress (etapa 036 do PLANO_BRASPRESS): os textos da
 * timeline e o enum `statusEntrega` documentados em
 * `ANALISE_EXAUSTIVA_API_BRASPRESS.md` §6.3/§6.4/§7.1. `PENDENTE` fica de fora
 * de propósito: a doc não diz em que fase ele está ("aguardando conferência"),
 * e gravar a fase errada é pior do que não reconhecer.
 */
const VOCABULARIO_BRASPRESS: Readonly<Record<string, FaseCanonica>> = {
  "grupo de ocorrencias genericas": "ocorrencia",
  "encomenda na origem": "coletado",
  "disponivel na filial": "distribuicao",
  "saiu para entrega": "em_rota",
  "em rota de entrega": "em_rota",
  "entrega realizada": "entregue",
  "em transito": "transferencia",
  finalizado: "entregue",
  entregue: "entregue",
  coletado: "coletado",
  cancelado: "cancelado",
};

/**
 * Vocabulário genérico (Total Express, webhook livre, frota própria). Ordem importa:
 * `faseDoGenerico` procura primeiro a chave mais longa, então "nao entregue" vence
 * "entregue" e "out for delivery" vence "delivery".
 */
const VOCABULARIO_GENERICO: Readonly<Record<string, FaseCanonica>> = {
  "nao entregue": "ocorrencia",
  "sem sucesso": "ocorrencia",
  "tentativa de entrega": "ocorrencia",
  "saiu para entrega": "em_rota",
  "out for delivery": "em_rota",
  "em rota": "em_rota",
  "in transit": "transferencia",
  transferencia: "transferencia",
  transito: "transferencia",
  distribuicao: "distribuicao",
  "no destino": "no_destino",
  destino: "no_destino",
  coletado: "coletado",
  coletada: "coletado",
  "picked up": "coletado",
  collected: "coletado",
  agendada: "coleta_agendada",
  agendado: "coleta_agendada",
  scheduled: "coleta_agendada",
  assigned: "coleta_agendada",
  entreg: "entregue",
  delivered: "entregue",
  ocorrenc: "ocorrencia",
  problema: "ocorrencia",
  incidente: "ocorrencia",
  falha: "ocorrencia",
  failed: "ocorrencia",
  failure: "ocorrencia",
  recusa: "ocorrencia",
  refused: "ocorrencia",
  avaria: "ocorrencia",
  damaged: "ocorrencia",
  extravi: "extraviado",
  lost: "extraviado",
  devolv: "devolvido",
  return: "devolvido",
  withdrawn: "devolvido",
  cancelad: "cancelado",
  cancel: "cancelado",
  cotad: "cotado",
  cotacao: "cotado",
  quoted: "cotado",
  pending: "cotado",
};

const VOCABULARIOS: Readonly<
  Record<string, Readonly<Record<string, FaseCanonica>>>
> = {
  rodonaves: VOCABULARIO_GENERICO,
  lalamove: VOCABULARIO_LALAMOVE,
  "melhor-envio": VOCABULARIO_MELHOR_ENVIO,
  braspress: VOCABULARIO_BRASPRESS,
  "total-express": VOCABULARIO_GENERICO,
  frota: VOCABULARIO_GENERICO,
};

/**
 * Status escrito exatamente no vocabulário do enum `entrega_status`. Vale para qualquer
 * transportadora e roda antes do vocabulário próprio: quem já fala a língua do banco não
 * precisa de tradução.
 */
const DIRETO_NO_ENUM: Readonly<Record<string, EntregaStatusGravavel>> = {
  "aguardando producao": "aguardando_producao",
  "pronto despacho": "pronto_despacho",
  "cotacao frete": "cotacao_frete",
  "nf emitida": "nf_emitida",
  despach: "despachado",
  "em transito": "em_transito",
  "saiu entrega": "saiu_entrega",
  entregue: "entregue",
  ocorrenc: "ocorrencia",
  finaliz: "finalizado",
};

function encontrar(
  bruto: string,
  vocabulario: Readonly<Record<string, FaseCanonica>>,
): FaseCanonica | null {
  if (Object.prototype.hasOwnProperty.call(vocabulario, bruto)) {
    return vocabulario[bruto];
  }
  const chaves = Object.keys(vocabulario).sort((a, b) => b.length - a.length);
  for (const chave of chaves) {
    if (bruto.includes(chave)) return vocabulario[chave];
  }
  return null;
}

/** Fase canônica de um status bruto qualquer da transportadora. */
export function faseDeStatusBruto(
  slug: CarrierSlug | "generico",
  bruto: string | null | undefined,
): FaseCanonica | null {
  const chave = normalizar(bruto);
  if (!chave) return null;
  return encontrar(chave, VOCABULARIOS[slug] ?? VOCABULARIO_GENERICO);
}

/**
 * Negação antes de uma fase final: "nao entregue", "not delivered", "sem
 * sucesso na entrega". Sem esta guarda, `DIRETO_NO_ENUM` casava o "entreg" de
 * dentro de "nao entregue" e gravava `entregue` — entrega que não aconteceu
 * aparecia como concluída no webhook genérico.
 */
const NEGACAO_DE_FASE_FINAL =
  /\b(?:nao|not|sem|non)(?:\s+\w+){0,2}\s+(?:entreg\w*|deliver\w*|devolv\w*|return\w*|sucesso|success\w*|concluid\w*|complet\w*|finaliz\w*)/;

/**
 * Status bruto -> valor do enum `entrega_status`, pronto para gravar em `entregas`.
 * `null` quando ninguém reconhece o texto: melhor não gravar do que gravar errado.
 */
export function paraEntregaStatus(
  slug: CarrierSlug | "generico",
  bruto: string | null | undefined,
): EntregaStatusGravavel | null {
  const chave = normalizar(bruto);
  if (!chave) return null;

  if (NEGACAO_DE_FASE_FINAL.test(chave)) return "ocorrencia";

  for (const direto of Object.keys(DIRETO_NO_ENUM).sort((a, b) => b.length - a.length)) {
    if (chave.includes(direto)) return DIRETO_NO_ENUM[direto];
  }

  const fase = faseDeStatusBruto(slug, chave);
  return fase === null ? null : ENTREGA_STATUS_POR_FASE[fase];
}

/** Resultado completo, para quem precisa saber se o texto foi reconhecido. */
export interface StatusClassificado {
  readonly fase: FaseCanonica | null;
  readonly entregaStatus: EntregaStatusGravavel | null;
  readonly reconhecido: boolean;
}

export function classificarStatus(
  slug: CarrierSlug | "generico",
  bruto: string | null | undefined,
): StatusClassificado {
  const entregaStatus = paraEntregaStatus(slug, bruto);
  return {
    fase: faseDeStatusBruto(slug, bruto),
    entregaStatus,
    reconhecido: entregaStatus !== null,
  };
}