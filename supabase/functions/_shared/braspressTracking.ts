/**
 * Etapas 036 e 037 do PLANO_BRASPRESS: o rastreio da Braspress chega em duas
 * geracoes. A v1/v2 so traz o estado atual do conhecimento (`dataOcorrencia` +
 * `ultimaOcorrencia`); a v3 acrescenta `timeline` e `ocorrencias` com a data de
 * cada passo (ver `ANALISE_EXAUSTIVA_API_BRASPRESS.md` §4.3/§4.4).
 *
 * Aqui as duas viram o mesmo evento canonico, na mesma fase do resto do app, e
 * as datas sao lidas como horario de Brasilia: `DD/MM/YYYY HH:mm` e hora local,
 * entao um evento das 23h continua sendo daquele dia - antes, interpretado como
 * UTC, ele caia no dia seguinte e a tela contava um dia a mais no prazo.
 *
 * Sem `Deno.*` de proposito - o vitest importa direto.
 */
import {
  FASE_LABELS,
  faseDeStatusBruto,
  paraEntregaStatus,
  type EntregaStatusGravavel,
  type FaseCanonica,
} from "./carrierStatusCanonico.ts";

/** Fuso fixo de Brasilia: o Brasil nao tem mais horario de verao desde 2019. */
const OFFSET_BRASILIA_MINUTOS = -180;

export interface DataBraspressNormalizada {
  /** Wall clock local em ISO 8601 com offset: `2026-12-12T23:30:00-03:00`. */
  readonly isoLocal: string;
  /** O mesmo instante em UTC: `2026-12-13T02:30:00.000Z`. */
  readonly isoUtc: string;
  /** Dia no calendario de Brasilia: `2026-12-12`. */
  readonly diaLocal: string;
}

export interface EventoBraspressNormalizado {
  readonly descricao: string;
  readonly fase: FaseCanonica | null;
  readonly faseLabel: string | null;
  readonly data: DataBraspressNormalizada | null;
}

export interface TimelineBraspressNormalizada {
  readonly eventos: readonly EventoBraspressNormalizado[];
  /** `true` quando o conhecimento veio na v3 (com `timeline`). */
  readonly temTimeline: boolean;
  readonly faseAtual: FaseCanonica | null;
  readonly statusAtual: EntregaStatusGravavel | null;
}

const DATA_BR = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/;
const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?(Z|[+-]\d{2}:?\d{2})?$/;

function doisDigitos(valor: number): string {
  return String(valor).padStart(2, "0");
}

function montar(
  ano: number,
  mes: number,
  dia: number,
  hora: number,
  minuto: number,
  segundo: number,
  offsetMinutos: number,
): DataBraspressNormalizada | null {
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  if (hora > 23 || minuto > 59 || segundo > 59) return null;

  const instante =
    Date.UTC(ano, mes - 1, dia, hora, minuto, segundo) - offsetMinutos * 60_000;
  const utc = new Date(instante);
  if (Number.isNaN(utc.getTime())) return null;
  // Data que nao existe (31/02): `Date` rola para o mes seguinte - recusa.
  const conferido = new Date(Date.UTC(ano, mes - 1, dia));
  if (conferido.getUTCDate() !== dia) return null;

  const local = new Date(instante + offsetMinutos * 60_000);
  const sinal = offsetMinutos < 0 ? "-" : "+";
  const absoluto = Math.abs(offsetMinutos);
  return {
    isoLocal:
      `${local.getUTCFullYear()}-${doisDigitos(local.getUTCMonth() + 1)}-` +
      `${doisDigitos(local.getUTCDate())}T${doisDigitos(local.getUTCHours())}:` +
      `${doisDigitos(local.getUTCMinutes())}:${doisDigitos(local.getUTCSeconds())}` +
      `${sinal}${doisDigitos(Math.floor(absoluto / 60))}:${doisDigitos(absoluto % 60)}`,
    isoUtc: utc.toISOString(),
    diaLocal:
      `${local.getUTCFullYear()}-${doisDigitos(local.getUTCMonth() + 1)}-` +
      doisDigitos(local.getUTCDate()),
  };
}

/**
 * Data da Braspress -> instante normalizado. Sem horario, o evento e do inicio
 * do dia local (00:00). Texto irreconhecivel devolve `null`: e melhor mostrar o
 * evento sem data do que inventar uma.
 */
export function dataBraspressParaIso(bruto: unknown): DataBraspressNormalizada | null {
  if (typeof bruto !== "string") return null;
  const texto = bruto.trim();
  if (!texto) return null;

  const brasileira = DATA_BR.exec(texto);
  if (brasileira) {
    return montar(
      Number(brasileira[3]),
      Number(brasileira[2]),
      Number(brasileira[1]),
      Number(brasileira[4] ?? 0),
      Number(brasileira[5] ?? 0),
      Number(brasileira[6] ?? 0),
      OFFSET_BRASILIA_MINUTOS,
    );
  }

  const iso = DATA_ISO.exec(texto);
  if (!iso) return null;
  const fuso = iso[7];
  // Com `Z` ou offset explicito o texto ja diz o instante: respeita.
  if (fuso) {
    const instante = new Date(texto.replace(" ", "T"));
    if (Number.isNaN(instante.getTime())) return null;
    const local = new Date(instante.getTime() + OFFSET_BRASILIA_MINUTOS * 60_000);
    return {
      isoLocal:
        `${local.getUTCFullYear()}-${doisDigitos(local.getUTCMonth() + 1)}-` +
        `${doisDigitos(local.getUTCDate())}T${doisDigitos(local.getUTCHours())}:` +
        `${doisDigitos(local.getUTCMinutes())}:${doisDigitos(local.getUTCSeconds())}` +
        `-03:00`,
      isoUtc: instante.toISOString(),
      diaLocal:
        `${local.getUTCFullYear()}-${doisDigitos(local.getUTCMonth() + 1)}-` +
        doisDigitos(local.getUTCDate()),
    };
  }

  return montar(
    Number(iso[1]),
    Number(iso[2]),
    Number(iso[3]),
    Number(iso[4] ?? 0),
    Number(iso[5] ?? 0),
    Number(iso[6] ?? 0),
    OFFSET_BRASILIA_MINUTOS,
  );
}

function textoDe(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function eventosDaTimeline(bruto: unknown): EventoBraspressNormalizado[] {
  if (!Array.isArray(bruto)) return [];
  const eventos: EventoBraspressNormalizado[] = [];
  for (const item of bruto) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const campos = item as Record<string, unknown>;
    const descricao = textoDe(campos.descricao);
    if (!descricao) continue;
    const fase = faseDeStatusBruto("braspress", descricao);
    eventos.push({
      descricao,
      fase,
      faseLabel: fase === null ? null : FASE_LABELS[fase],
      data: dataBraspressParaIso(campos.data),
    });
  }
  return eventos;
}

/** Cronologico, com os eventos sem data no fim e a ordem original preservada. */
function ordenar(eventos: readonly EventoBraspressNormalizado[]): EventoBraspressNormalizado[] {
  return eventos
    .map((evento, indice) => ({ evento, indice }))
    .sort((a, b) => {
      const dataA = a.evento.data?.isoUtc;
      const dataB = b.evento.data?.isoUtc;
      if (dataA && dataB) return dataA < dataB ? -1 : dataA > dataB ? 1 : a.indice - b.indice;
      if (dataA) return -1;
      if (dataB) return 1;
      return a.indice - b.indice;
    })
    .map(({ evento }) => evento);
}

/**
 * Conhecimento da Braspress -> timeline canonica. v3 entrega a timeline cheia;
 * v1/v2 entrega um evento unico com o estado atual, para a tela nunca ficar
 * vazia so porque a conta ainda nao tem a v3.
 */
export function normalizarTimelineBraspress(
  conhecimento: unknown,
): TimelineBraspressNormalizada {
  const campos =
    conhecimento && typeof conhecimento === "object" && !Array.isArray(conhecimento)
      ? (conhecimento as Record<string, unknown>)
      : {};

  const temTimeline = Array.isArray(campos.timeline) && campos.timeline.length > 0;
  const eventos = temTimeline
    ? ordenar(eventosDaTimeline(campos.timeline))
    : (() => {
        const descricao = textoDe(campos.ultimaOcorrencia) || textoDe(campos.status);
        if (!descricao) return [] as EventoBraspressNormalizado[];
        const fase = faseDeStatusBruto("braspress", descricao);
        return [
          {
            descricao,
            fase,
            faseLabel: fase === null ? null : FASE_LABELS[fase],
            data: dataBraspressParaIso(campos.dataOcorrencia),
          },
        ];
      })();

  // A fase atual vem primeiro do status oficial de entrega; a timeline e o
  // plano B (texto livre) e `status` e o plano C.
  const faseDoStatus =
    faseDeStatusBruto("braspress", textoDe(campos.statusEntrega)) ??
    faseDeStatusBruto("braspress", textoDe(campos.status));
  const ultimoEvento = [...eventos].reverse().find((evento) => evento.fase !== null);
  const faseAtual = faseDoStatus ?? ultimoEvento?.fase ?? null;

  return {
    eventos,
    temTimeline,
    faseAtual,
    statusAtual:
      faseAtual === null
        ? paraEntregaStatus("braspress", textoDe(campos.statusEntrega))
        : paraEntregaStatus("braspress", textoDe(campos.statusEntrega)) ??
          paraEntregaStatus("braspress", textoDe(campos.status)),
  };
}