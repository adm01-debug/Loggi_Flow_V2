/**
 * Etapa 165 do plano de transportadoras — WhatsApp por marco.
 *
 * O cliente final nao quer saber a fase interna da transportadora: quer saber se a
 * encomenda foi coletada, se chegou na cidade dele, se saiu para entrega e se foi
 * entregue. Este modulo responde duas perguntas:
 *
 * 1. o envio chegou a um marco novo? (fase canonica anterior -> atual)
 * 2. qual e o texto desse marco? (`template` + variaveis)
 *
 * Sem `Deno.*` de proposito — o vitest importa direto, e a edge
 * `notify-client-status` e quem decide o telefone e o envio.
 */
import {
  FASE_LABELS,
  type FaseCanonica,
} from "./carrierStatusCanonico.ts";

/** Nome do marco — e tambem o `template` gravado em `notificacoes_envio`. */
export type MarcoDoCliente =
  | "coletado"
  | "chegou_cidade"
  | "saiu_entrega"
  | "entregue";

/**
 * Fases canonicas que valem aviso. `transferencia` tambem conta como "chegou na
 * cidade": e o vocabulario que as transportadoras usam para a carga dentro da
 * malha, e sem ela o cliente ficaria sem aviso entre a coleta e a entrega.
 */
const MARCO_POR_FASE: Readonly<Record<string, MarcoDoCliente>> = {
  coletado: "coletado",
  transferencia: "chegou_cidade",
  distribuicao: "chegou_cidade",
  no_destino: "chegou_cidade",
  em_rota: "saiu_entrega",
  entregue: "entregue",
};

/** Ordem em que os marcos acontecem — usada para nao avisar duas vezes. */
const ORDEM_DOS_MARCOS: readonly MarcoDoCliente[] = [
  "coletado",
  "chegou_cidade",
  "saiu_entrega",
  "entregue",
];

export function marcoDaFase(fase: string | null | undefined): MarcoDoCliente | null {
  if (!fase) return null;
  return MARCO_POR_FASE[String(fase).trim().toLowerCase()] ?? null;
}

/**
 * Marco cujo aviso deve sair agora. Só avisa quando o envio **chega** a um marco
 * que ainda nao foi avisado: repetir a mesma fase (o rastreio grava o mesmo evento
 * várias vezes) nao gera mensagem nova, e fase fora de marco (`ocorrencia`,
 * `cancelado`) nao usa este canal — tem aviso próprio.
 *
 * `marcosJaAvisados` vem de `notificacoes_envio` (gatilho `marco-entrega`), então
 * uma falha de envio pode ser recuperada na proxima leitura sem duplicar o que já saiu.
 */
export function marcoNaoAvisado(
  faseAnterior: string | null | undefined,
  faseAtual: string | null | undefined,
  marcosJaAvisados: Iterable<string>,
): MarcoDoCliente | null {
  const atual = marcoDaFase(faseAtual);
  if (!atual) return null;
  const avisados = new Set(marcosJaAvisados);
  if (avisados.has(atual)) return null;
  const anterior = marcoDaFase(faseAnterior);
  // Mesma fase de novo (o rastreio grava o evento várias vezes): nada de novo.
  if (anterior === atual) return null;
  // Fase anterior a frente do marco atual (ex.: evento fora de ordem) nao avisa.
  if (
    anterior &&
    ORDEM_DOS_MARCOS.indexOf(anterior) > ORDEM_DOS_MARCOS.indexOf(atual)
  ) {
    return null;
  }
  return atual;
}

export interface DadosDoMarco {
  numero_entrega: string;
  fase: FaseCanonica | string;
  codigo_rastreamento?: string | null;
  previsao_entrega?: string | null;
  cliente_nome?: string | null;
  /** Rastreio no site da transportadora, quando o despacho gravou o link. */
  link_rastreamento?: string | null;
  /** Base publica do app (ex.: `https://app.promo.com.br`). */
  app_url?: string | null;
}

export interface MensagemDoMarco {
  template: MarcoDoCliente;
  message: string;
}

const TITULO_DO_MARCO: Readonly<Record<MarcoDoCliente, string>> = {
  coletado: "Sua encomenda foi coletada",
  chegou_cidade: "Sua encomenda chegou na cidade de destino",
  saiu_entrega: "Sua encomenda saiu para entrega",
  entregue: "Sua encomenda foi entregue",
};

function dataCurta(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return null;
  // Dia/mes no fuso de Sao Paulo, que e o da operacao.
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(data);
}

/** Link de rastreio: o da transportadora quando existe, senao o publico do app. */
export function linkDoMarco(dados: DadosDoMarco): string | null {
  const daTransportadora = dados.link_rastreamento?.trim();
  if (daTransportadora) return daTransportadora;
  const codigo = (dados.codigo_rastreamento || dados.numero_entrega || "").trim();
  const base = dados.app_url?.trim();
  if (!base || !codigo) return null;
  return `${base.replace(/\/+$/, "")}/rastrear?code=${encodeURIComponent(codigo)}`;
}

/**
 * Texto do aviso. Nunca inventa dado: sem previsao, a linha some; sem link, o
 * parágrafo some.
 */
export function mensagemDoMarco(
  marco: MarcoDoCliente,
  dados: DadosDoMarco,
): MensagemDoMarco {
  const linhas = [
    `📦 *Loggi Flow* — ${TITULO_DO_MARCO[marco]}`,
    "",
    `Pedido: *${dados.numero_entrega}*`,
  ];
  if (marco === "entregue") {
    linhas.push(`Status: *${FASE_LABELS.entregue}*`);
  } else {
    const previsao = dataCurta(dados.previsao_entrega);
    if (previsao) linhas.push(`Previsão de entrega: ${previsao}`);
  }
  const link = linkDoMarco(dados);
  if (link) {
    linhas.push("", `Acompanhe: ${link}`);
  }
  if (dados.cliente_nome) {
    linhas.push("", `Olá, ${dados.cliente_nome}!`);
  }
  return { template: marco, message: linhas.join("\n") };
}
