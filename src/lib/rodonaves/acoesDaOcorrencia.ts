/**
 * Próximo passo sugerido para cada ocorrência RTE (etapas 073 e 074).
 *
 * O rastreio diz *o que aconteceu*; o operador ainda precisa saber *o que
 * fazer*. Aqui a exceção vira pendência com responsável e severidade:
 *  - 073: toda exceção aberta (avaria, extravio, recusa, devolução) já nasce
 *    como ocorrência acionável, com severidade crítica quando cabe.
 *  - 074: endereço não localizado, destinatário ausente, recusa e extravio
 *    recebem a ação seguinte (confirmar endereço, reagendar, devolver,
 *    indenizar) num clique.
 */

import {
  EXCEPTION_LABELS,
  exceptionFromProcedaCode,
  normalizeCode,
} from "./eventCodes";
import type { RTEExceptionCategory, RTERawEvent } from "./eventCodes";
import type { TrackingResponse } from "./trackingTypes";

export type AcaoOcorrencia =
  | "confirmar-endereco"
  | "reagendar"
  | "devolucao"
  | "indenizacao"
  | "contato-cliente"
  | "acompanhar"
  | "nenhuma";

export interface AcaoSugerida {
  /** Categoria de exceção que originou a sugestão. */
  readonly categoria: RTEExceptionCategory;
  /** Rótulo da categoria (EXCEPTION_LABELS) — vem pronta de quem chama. */
  readonly rotulo: string;
  readonly acao: AcaoOcorrencia;
  /** Texto do botão, já no imperativo. */
  readonly texto: string;
  readonly critico: boolean;
  /** Para onde a ação leva (rota relativa ou destino externo). */
  readonly destino: string;
}

const ACOES: Readonly<
  Record<RTEExceptionCategory, Omit<AcaoSugerida, "categoria" | "rotulo">>
> = {
  endereco_nao_localizado: {
    acao: "confirmar-endereco",
    texto: "Pedir confirmação do endereço",
    critico: false,
    destino: "contato-cliente",
  },
  pessoa_nao_localizada: {
    acao: "contato-cliente",
    texto: "Ligar para o destinatário",
    critico: false,
    destino: "contato-cliente",
  },
  tentativa: {
    acao: "reagendar",
    texto: "Reagendar entrega",
    critico: false,
    destino: "reagendar",
  },
  reagendado: {
    acao: "acompanhar",
    texto: "Acompanhar a nova data",
    critico: false,
    destino: "rastreio",
  },
  estabelecimento_fechado: {
    acao: "reagendar",
    texto: "Reagendar entrega",
    critico: false,
    destino: "reagendar",
  },
  aguardando_retirada: {
    acao: "contato-cliente",
    texto: "Avisar sobre a retirada no balcão",
    critico: false,
    destino: "contato-cliente",
  },
  recusa: {
    acao: "devolucao",
    texto: "Iniciar devolução",
    critico: true,
    destino: "devolucao",
  },
  devolucao: {
    acao: "devolucao",
    texto: "Acompanhar a devolução",
    critico: true,
    destino: "devolucao",
  },
  extravio: {
    acao: "indenizacao",
    texto: "Abrir indenização",
    critico: true,
    destino: "indenizacao",
  },
  avaria: {
    acao: "indenizacao",
    texto: "Abrir indenização por avaria",
    critico: true,
    destino: "indenizacao",
  },
  parcial: {
    acao: "acompanhar",
    texto: "Conferir o saldo da entrega",
    critico: false,
    destino: "rastreio",
  },
};

/**
 * Código de ocorrência do portal → categoria de exceção.
 *
 * Os códigos não são ProcedaCode: no portal 6 é "endereço não localizado",
 * enquanto no Proceda 6 é "pessoa não localizada". `procedaCode` no fim é o
 * passo do Proceda que o próprio mapa da RTE declara para o código.
 */
const OCORRENCIA: Readonly<
  Record<string, { categoria: RTEExceptionCategory; proceda?: string }>
> = {
  "3": { categoria: "recusa", proceda: "3" },
  "6": { categoria: "endereco_nao_localizado", proceda: "5" },
  "14": { categoria: "avaria", proceda: "8" },
  "19": { categoria: "reagendado", proceda: "10" },
  "20": { categoria: "tentativa", proceda: "2" },
  "21": { categoria: "estabelecimento_fechado", proceda: "4" },
  "23": { categoria: "extravio", proceda: "9" },
  "25": { categoria: "devolucao", proceda: "11" },
  "27": { categoria: "extravio", proceda: "9" },
  "28": { categoria: "pessoa_nao_localizada", proceda: "6" },
};

export type ResultadoAcao =
  | { readonly tipo: "acao"; readonly acao: AcaoSugerida }
  | { readonly tipo: "extravio" };

/**
 * Categoria da exceção a partir do `CodigoOcorrencia` do portal/lote.
 * Atenção: esse código **não** é ProcedaCode — 6 aqui é "endereço não
 * localizado" na tabela do portal, mas 6 em Proceda é "pessoa não localizada".
 */
export function categoriaDoEvento(evento: {
  readonly codigo: string | null;
  readonly descricao?: string;
}): RTEExceptionCategory | null {
  const codigo = normalizeCode(evento.codigo);
  if (codigo === "") return null;
  return OCORRENCIA[codigo]?.categoria ?? null;
}

/** Próximo passo de uma categoria, com o rótulo de `EXCEPTION_LABELS`. */
export function acaoParaCategoria(
  categoria: RTEExceptionCategory,
): AcaoSugerida {
  return {
    categoria,
    rotulo: EXCEPTION_LABELS[categoria],
    ...ACOES[categoria],
  };
}

/**
 * Avalia um evento cru do rastreio (aceita `eventCode`/`procedaCode` ou o
 * `CodigoOcorrencia` do lote) e devolve o próximo passo, quando há um.
 */
export function avaliarEvento(evento: RTERawEvent): ResultadoAcao | null {
  // `system: "step"` é outra numeração (série 200) e não descreve exceção.
  if (evento.system === "step") return null;
  const porProceda = exceptionFromProcedaCode(evento.procedaCode);
  const categoria =
    porProceda ?? categoriaDoEvento({ codigo: normalizeCode(evento.eventCode) });
  if (categoria === null) return null;
  if (categoria === "extravio") return { tipo: "extravio" };
  return { tipo: "acao", acao: acaoParaCategoria(categoria) };
}

export interface ResumoOcorrencias {
  /** Ações sugeridas, uma por categoria, na ordem em que apareceram. */
  readonly acoes: readonly AcaoSugerida[];
  /** `true` quando o rastreio registrou extravio/roubo (alerta crítico 059). */
  readonly extravio: boolean;
}

/**
 * Percorre a linha do tempo (mais recente do lado do chamador) e devolve as
 * ações sugeridas sem repetir categoria. A primeira ocorrência de extravio já
 * encerra a coleta: extravio domina qualquer outro passo.
 */
export function resumoAcoesDosEventos(
  eventos: readonly RTERawEvent[],
): ResumoOcorrencias {
  const vistos = new Set<RTEExceptionCategory>();
  const acoes: AcaoSugerida[] = [];
  let extravio = false;
  for (const evento of eventos) {
    const avaliado = avaliarEvento(evento);
    if (avaliado === null) continue;
    if (avaliado.tipo === "extravio") {
      extravio = true;
      break;
    }
    if (vistos.has(avaliado.acao.categoria)) continue;
    vistos.add(avaliado.acao.categoria);
    acoes.push(avaliado.acao);
  }
  return { acoes, extravio };
}

/**
 * Atalho para a tela de rastreio: converte a linha do tempo já normalizada
 * (`EventoTimeline`) em eventos crus e devolve o resumo.
 */
export function resumoAcoesDoRastreio(
  rastreio: TrackingResponse,
): ResumoOcorrencias {
  const crus: RTERawEvent[] = [...rastreio.events]
    .reverse()
    .map((evento) => ({
      system: "event",
      eventCode: evento.codigo,
      date: evento.data ? `${evento.data}T${evento.hora || "00:00"}` : null,
      description: evento.descricao,
    }));
  return resumoAcoesDosEventos(crus);
}
