/**
 * Motor de sincronizacao de rastreio por transportadora — etapas 065 a 092 do
 * PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS (Fase 5).
 *
 * Antes deste modulo a Fase 5 existia so como plano: `braspressTracking.ts`
 * sabia transformar a resposta da Braspress em eventos canonicos, mas nada
 * decidia *quais* envios consultar, *quando* parar de consultar, *o que* ja
 * estava gravado e *o que* fazer com varios conhecimentos para a mesma NF.
 * O resultado pratico era o operador abrindo o site da Braspress para saber se
 * o frete andou.
 *
 * Aqui fica a decisao pura (sem `Deno.*` e sem banco, para o vitest importar
 * direto). A edge `braspress-sync` so faz o que depende de runtime: ler a fila,
 * chamar o `carrier-gateway` e gravar o que estas funcoes mandam gravar.
 */
import { ehFaseFinal, type FaseCanonica } from "./carrierStatusCanonico.ts";
import { atrasoEmDiasUteis, diasUteisEntre } from "./diasUteis.ts";
import type {
  EventoBraspressNormalizado,
  TimelineBraspressNormalizada,
} from "./braspressTracking.ts";

/** Etapa 078: a API da Braspress nao guarda historico indefinidamente. */
export const JANELA_DIAS_RASTREIO = 90;

/** Etapa 078: depois da entrega ainda vale consultar uma semana (comprovante). */
export const DIAS_APOS_ENTREGA = 7;

/** Etapa 085: 48 h uteis sem evento novo = frete parado (2 dias uteis). */
export const DIAS_UTEIS_PARA_PARADO = 2;

/** Etapa 072: teto por lote, para 500 envios nao estourarem a edge. */
export const LOTE_PADRAO = 50;

/** Envio na fila de sincronizacao (`envios_transportadora` + entrega). */
export interface EnvioParaSync {
  readonly id: string;
  /** Numero da NF-e (etapa 066). Sem ele a busca cai para o numero do pedido. */
  readonly numeroNf?: string | null;
  /** Numero do pedido comercial (etapa 069) — reserva quando a NF nao existe. */
  readonly numeroPedido?: string | null;
  /** CNPJ/CPF tomador que a Braspress espera (etapa 065). */
  readonly documento?: string | null;
  /** Quando o envio foi criado; base da janela de 90 dias (etapa 078). */
  readonly criadoEm?: string | null;
  /** Prazo cotado, para comparar com a previsao da API (etapa 083). */
  readonly prazoPrevisto?: string | null;
  /** Fase canonica ja gravada no envio. */
  readonly statusNormalizado?: FaseCanonica | null;
  /** Instante do ultimo evento conhecido (etapa 085). */
  readonly ultimoEventoEm?: string | null;
  /** Data de entrega, quando ja existe. */
  readonly entregueEm?: string | null;
  /** Cancelamento explicito. */
  readonly canceladoEm?: string | null;
}

/**
 * Etapa 065 — tomador do frete. A Braspress casa a consulta pelo CNPJ de quem
 * contratou o frete, e quem contrata muda com o tipo:
 *
 * - **CIF**: o frete e da Promo (vendedor), entao o tomador e o CNPJ da Promo;
 * - **FOB**: o frete e do comprador, entao o tomador e o CNPJ do cliente;
 * - **cortesia**: a Promo banca o frete como cortesia — mesmo tomador do CIF.
 *
 * `cnpjProprio` vem do secret `BRASPRESS_CNPJ_TOMADOR`. Sem ele a funcao devolve
 * o CNPJ do cliente, que e o comportamento anterior: preferimos consultar com o
 * documento que ja funcionava a mandar vazio e perder o rastreio inteiro. Quem
 * chama registra o aviso — aqui nao ha log de proposito, para a regra continuar
 * pura e testavel.
 *
 * O caso "consignado" do plano (tomador e um terceiro consignatario) nao entra:
 * nao existe coluna de consignatario no banco, entao nao ha de onde tirar o
 * documento. Fica registrado no plano como pendencia de modelagem.
 */
export function documentoDoTomador(entrada: {
  tipoFrete?: string | null;
  cnpjCliente?: string | null;
  cnpjProprio?: string | null;
}): string | null {
  const tipo = (entrada.tipoFrete ?? "").trim().toLowerCase();
  const proprio = (entrada.cnpjProprio ?? "").trim();
  const doCliente = (entrada.cnpjCliente ?? "").trim();
  const pagaAPromo = tipo === "cif" || tipo === "cortesia";
  if (pagaAPromo && proprio !== "") return proprio;
  return doCliente !== "" ? doCliente : null;
}

/** `true` quando o tipo de frete pede o CNPJ da Promo e o secret nao existe. */
export function faltaCnpjDoTomador(entrada: {
  tipoFrete?: string | null;
  cnpjProprio?: string | null;
}): boolean {
  const tipo = (entrada.tipoFrete ?? "").trim().toLowerCase();
  const proprio = (entrada.cnpjProprio ?? "").trim();
  return (tipo === "cif" || tipo === "cortesia") && proprio === "";
}

export type EstrategiaConsulta = "porNf" | "porPedido";

export type MotivoParada =
  "fase_final" | "janela_vencida" | "sem_identificador" | "sem_documento";

export interface DecisaoConsulta {
  readonly envioId: string;
  readonly consultar: boolean;
  readonly estrategia: EstrategiaConsulta | null;
  readonly parametro: string | null;
  readonly motivoParada: MotivoParada | null;
  /** Texto para a tela e para o log; nunca generico. */
  readonly motivo: string;
}

function somenteDigitos(valor: string | null | undefined): string {
  return typeof valor === "string" ? valor.replace(/\D/g, "") : "";
}

function instante(valor: string | null | undefined): number | null {
  if (typeof valor !== "string" || valor.trim() === "") return null;
  const ms = Date.parse(valor);
  return Number.isFinite(ms) ? ms : null;
}

const DIA_MS = 24 * 60 * 60 * 1000;

/**
 * Etapas 065, 066, 069, 078 e 079 numa decisao so: consultar ou nao, por qual
 * chave, e por que nao.
 */
export function decidirConsulta(
  envio: EnvioParaSync,
  agora: Date | string = new Date(),
): DecisaoConsulta {
  const agoraMs =
    typeof agora === "string" ? Date.parse(agora) : agora.getTime();
  const base = { envioId: envio.id };

  if (instante(envio.canceladoEm) !== null) {
    return {
      ...base,
      consultar: false,
      estrategia: null,
      parametro: null,
      motivoParada: "fase_final",
      motivo: "Envio cancelado: sai da fila de rastreio.",
    };
  }

  if (ehFaseFinal(envio.statusNormalizado ?? null)) {
    return {
      ...base,
      consultar: false,
      estrategia: null,
      parametro: null,
      motivoParada: "fase_final",
      motivo: `Envio em fase final (${envio.statusNormalizado}): nao volta a andar.`,
    };
  }

  const entregueMs = instante(envio.entregueEm);
  if (
    entregueMs !== null &&
    agoraMs - entregueMs > DIAS_APOS_ENTREGA * DIA_MS
  ) {
    return {
      ...base,
      consultar: false,
      estrategia: null,
      parametro: null,
      motivoParada: "fase_final",
      motivo: `Entregue ha mais de ${DIAS_APOS_ENTREGA} dias: janela de comprovante encerrada.`,
    };
  }

  const criadoMs = instante(envio.criadoEm);
  if (criadoMs !== null && agoraMs - criadoMs > JANELA_DIAS_RASTREIO * DIA_MS) {
    return {
      ...base,
      consultar: false,
      estrategia: null,
      parametro: null,
      motivoParada: "janela_vencida",
      motivo: `Envio criado ha mais de ${JANELA_DIAS_RASTREIO} dias: a API nao devolve mais a trilha.`,
    };
  }

  const documento = somenteDigitos(envio.documento);
  const temDocumento = documento.length === 11 || documento.length === 14;

  const nf = (envio.numeroNf ?? "").trim();
  if (nf !== "") {
    if (!temDocumento) {
      return {
        ...base,
        consultar: false,
        estrategia: null,
        parametro: nf,
        motivoParada: "sem_documento",
        motivo:
          "Falta o CPF/CNPJ do tomador: a busca por NF na Braspress exige o documento, e consultar sem ele devolve 404.",
      };
    }
    return {
      ...base,
      consultar: true,
      estrategia: "porNf",
      parametro: nf,
      motivoParada: null,
      motivo: `Consultar pela NF ${nf} (v3).`,
    };
  }

  const pedido = (envio.numeroPedido ?? "").trim();
  if (pedido !== "") {
    if (!temDocumento) {
      return {
        ...base,
        consultar: false,
        estrategia: null,
        parametro: pedido,
        motivoParada: "sem_documento",
        motivo:
          "Falta o CPF/CNPJ do tomador: o rastreio por pedido tambem monta o caminho com o documento.",
      };
    }
    return {
      ...base,
      consultar: true,
      estrategia: "porPedido",
      parametro: pedido,
      motivoParada: null,
      motivo: `Sem NF no sistema: consultar pelo pedido ${pedido}.`,
    };
  }

  return {
    ...base,
    consultar: false,
    estrategia: null,
    parametro: null,
    motivoParada: "sem_identificador",
    motivo:
      "Envio sem NF e sem numero de pedido: nada para a transportadora procurar.",
  };
}

export interface LoteDeSync {
  readonly consultar: readonly DecisaoConsulta[];
  readonly parados: readonly DecisaoConsulta[];
  readonly restantes: number;
}

/**
 * Etapa 072: monta o lote a partir da fila, sem ultrapassar o limite. Quem nao
 * pode ser consultado sai listado em `parados` — a tela mostra o motivo em vez
 * de o envio ficar anos numa fila sem ninguem saber por que.
 */
export function selecionarLote(
  envios: readonly EnvioParaSync[],
  agora: Date | string = new Date(),
  limite: number = LOTE_PADRAO,
): LoteDeSync {
  const teto = Math.max(0, Math.floor(limite));
  const consultar: DecisaoConsulta[] = [];
  const parados: DecisaoConsulta[] = [];
  let restantes = 0;

  for (const envio of envios) {
    const decisao = decidirConsulta(envio, agora);
    if (!decisao.consultar) {
      parados.push(decisao);
      continue;
    }
    if (consultar.length >= teto) {
      restantes += 1;
      continue;
    }
    consultar.push(decisao);
  }

  return { consultar, parados, restantes };
}

/**
 * Etapa 073: chave de deduplicacao do evento. A mesma trilha consultada duas
 * vezes nao pode virar duas linhas em `eventos_rastreio` — o indice unico do
 * banco usa envio + data + codigo, e aqui a chave e a mesma, para o filtro
 * acontecer antes do insert.
 */
export function chaveDoEvento(
  envioId: string,
  evento: Pick<EventoBraspressNormalizado, "descricao" | "data">,
): string {
  const quando = evento.data?.isoUtc ?? "sem-data";
  return `${envioId}|${quando}|${evento.descricao.trim().toLowerCase()}`;
}

/** Etapa 073: so os eventos que ainda nao estao gravados, na ordem da API. */
export function eventosNovos(
  envioId: string,
  eventos: readonly EventoBraspressNormalizado[],
  chavesGravadas: ReadonlySet<string>,
): EventoBraspressNormalizado[] {
  const vistos = new Set(chavesGravadas);
  const novos: EventoBraspressNormalizado[] = [];
  for (const evento of eventos) {
    const chave = chaveDoEvento(envioId, evento);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    novos.push(evento);
  }
  return novos;
}

export interface AtualizacaoDoEnvio {
  readonly envioId: string;
  readonly statusNormalizado: FaseCanonica | null;
  readonly ultimoEventoEm: string | null;
  readonly ultimoEventoDescricao: string | null;
  readonly previsaoEntrega: string | null;
  /** Etapa 079: `true` quando o envio pode sair da fila. */
  readonly saiDaFila: boolean;
}

const FASE_POR_EVENTO_ORDEM: readonly FaseCanonica[] = [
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
];

/** O evento mais recente da trilha (por data; sem data vai para o fim). */
export function eventoMaisRecente(
  eventos: readonly EventoBraspressNormalizado[],
): EventoBraspressNormalizado | null {
  let escolhido: EventoBraspressNormalizado | null = null;
  let escolhidoMs = Number.NEGATIVE_INFINITY;
  for (const evento of eventos) {
    const ms = evento.data ? Date.parse(evento.data.isoUtc) : Number.NaN;
    const valor = Number.isFinite(ms) ? ms : Number.POSITIVE_INFINITY;
    if (escolhido === null || valor >= escolhidoMs) {
      escolhido = evento;
      escolhidoMs = valor;
    }
  }
  return escolhido;
}

/**
 * Etapa 074: o que gravar de volta no envio depois da consulta. A fase nunca
 * anda para tras (um evento antigo reprocessado nao devolve o frete).
 */
export function consolidarResposta(
  envio: EnvioParaSync,
  timeline: TimelineBraspressNormalizada,
  previsaoEntrega: string | null = null,
): AtualizacaoDoEnvio {
  const maisRecente = eventoMaisRecente(timeline.eventos);
  const faseDoEvento = maisRecente?.fase ?? timeline.faseAtual ?? null;

  const faseAtual = envio.statusNormalizado ?? null;
  let statusNormalizado = faseDoEvento ?? faseAtual;
  if (faseAtual !== null && faseDoEvento !== null) {
    const regride =
      FASE_POR_EVENTO_ORDEM.indexOf(faseDoEvento) <
      FASE_POR_EVENTO_ORDEM.indexOf(faseAtual);
    if (regride || ehFaseFinal(faseAtual)) {
      statusNormalizado = faseAtual;
    }
  }

  const ultimoEventoEm =
    maisRecente?.data?.isoUtc ?? envio.ultimoEventoEm ?? null;

  return {
    envioId: envio.id,
    statusNormalizado,
    ultimoEventoEm,
    ultimoEventoDescricao: maisRecente?.descricao ?? null,
    previsaoEntrega,
    saiDaFila: ehFaseFinal(statusNormalizado),
  };
}

export interface ConhecimentoDaResposta {
  readonly numero: string;
  readonly serie: string | null;
  readonly emissao: string | null;
  readonly nfs: readonly string[];
}

/**
 * Etapas 075, 076 e 077: a resposta v3 devolve `conhecimentos[]`. Um CT-e pode
 * cobrir varias NFs (redespacho) e uma NF pode aparecer em mais de um
 * conhecimento — agrupar por numero de conhecimento evita sobrescrever a
 * trilha de um com a do outro.
 */
export function conhecimentosCrusDaResposta(
  raw: unknown,
): Record<string, unknown>[] {
  return extrairLista(raw).filter(
    (item): item is Record<string, unknown> =>
      item !== null && typeof item === "object" && !Array.isArray(item),
  );
}

export function conhecimentosDaResposta(
  raw: unknown,
): ConhecimentoDaResposta[] {
  const lista = conhecimentosCrusDaResposta(raw);
  if (lista.length === 0) return [];

  const porNumero = new Map<string, ConhecimentoDaResposta>();
  for (const item of lista) {
    const registro = item;
    const numero = texto(
      registro.numero ?? registro.conhecimento ?? registro.cte,
    );
    if (numero === "") continue;

    const nfs = new Set<string>();
    const nfDireta = texto(
      registro.notaFiscal ?? registro.numeroNf ?? registro.nf,
    );
    if (nfDireta !== "") nfs.add(nfDireta);
    const listaNf = registro.notasFiscais ?? registro.nfs;
    if (Array.isArray(listaNf)) {
      for (const valor of listaNf) {
        const nf =
          typeof valor === "object" && valor !== null
            ? texto(
                (valor as Record<string, unknown>).numero ??
                  (valor as Record<string, unknown>).nf,
              )
            : texto(valor);
        if (nf !== "") nfs.add(nf);
      }
    }

    const anterior = porNumero.get(numero);
    porNumero.set(numero, {
      numero,
      serie: texto(registro.serie) || anterior?.serie || null,
      emissao:
        texto(registro.dataEmissao ?? registro.emissao) ||
        anterior?.emissao ||
        null,
      nfs: [...new Set([...(anterior?.nfs ?? []), ...nfs])],
    });
  }

  return [...porNumero.values()];
}

function extrairLista(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (raw === null || typeof raw !== "object") return [];
  const registro = raw as Record<string, unknown>;
  for (const chave of ["conhecimentos", "data", "resultado", "objetos"]) {
    const valor = registro[chave];
    if (Array.isArray(valor)) return valor;
    if (valor !== null && typeof valor === "object") {
      const interno = extrairLista(valor);
      if (interno.length > 0) return interno;
    }
  }
  return [];
}

function texto(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "string") return valor.trim();
  if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
  return "";
}

export type SituacaoDoPrazo = "no_prazo" | "atrasado" | "parado" | "final";

/**
 * Etapas 083, 084 e 085: compara a previsao com o prazo cotado, marca atraso e
 * detecta frete parado. Fase final vence tudo.
 */
export function situacaoDoPrazo(
  envio: EnvioParaSync,
  agora: Date | string = new Date(),
  previsaoEntrega: string | null = null,
): SituacaoDoPrazo {
  if (
    ehFaseFinal(envio.statusNormalizado ?? null) ||
    instante(envio.entregueEm) !== null ||
    instante(envio.canceladoEm) !== null
  ) {
    return "final";
  }

  const agoraMs =
    typeof agora === "string" ? Date.parse(agora) : agora.getTime();
  const previsaoMs = instante(previsaoEntrega);
  const prazoMs = instante(envio.prazoPrevisto);

  if (previsaoMs !== null && prazoMs !== null && previsaoMs > prazoMs) {
    return "atrasado";
  }

  if (atrasoEmDiasUteis(envio.prazoPrevisto, new Date(agoraMs)) > 0) {
    return "atrasado";
  }

  const ultimoMs = instante(envio.ultimoEventoEm);
  if (ultimoMs !== null) {
    const dias = diasUteisEntre(new Date(ultimoMs), new Date(agoraMs));
    if (dias >= DIAS_UTEIS_PARA_PARADO) return "parado";
  }

  return "no_prazo";
}
