import {
  normalizeCode,
  phaseFromStepCode,
  TYPE_UNITY_LABELS,
} from "./rodonaves-events.ts";
import type { LinhaEventoRastreio } from "./rodonaves-tracking.ts";

/**
 * Etapa 057 — etapas detalhadas (`trackingSteps`).
 *
 * O passo é de outro sistema da RTE: `StepCode` (série 200) diz o que aconteceu
 * na malha e `TypeUnity` diz quem executou (`CTC` triagem, `FRQ` rota fixa).
 * Tratar isso junto do `EventCode` embaralhava as fases, então a conversão fica
 * aqui, separada, e as linhas gravadas usam `fonte: "rodonaves-steps"`.
 */
export interface PassoDetalhado {
  /** Código bruto do passo (série 200, ex.: 204). */
  readonly codigo: string;
  /** Fase canônica derivada do `StepCode` — nunca do `EventCode`. */
  readonly fase: string;
  /** Tipo de unidade (`CTC`, `FRQ`, `CD`, ...) quando a RTE informa. */
  readonly tipoUnidade: string | null;
  /** Tradução do `TypeUnity` para linguagem de operação. */
  readonly tipoUnidadeRotulo: string | null;
  /** Unidade/filial que executou o passo. */
  readonly unidade: string | null;
  readonly cidade: string | null;
  readonly uf: string | null;
  /** Data em `AAAA-MM-DD`. */
  readonly data: string;
  /** Hora em `HH:MM`. */
  readonly hora: string;
  readonly descricao: string;
}

function texto(v: unknown): string | null {
  if (typeof v === "string" && v.trim() !== "") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

function comoObjeto(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

/** Lista de passos do payload, aceitando envelope do edge e lista solta. */
function listaDePassos(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const envelope = comoObjeto(payload);
  if (!envelope) return [];
  for (const chave of ["steps", "Steps", "stepsDetail", "trackingSteps"]) {
    const valor = envelope[chave];
    if (Array.isArray(valor)) return valor;
  }
  const interno = comoObjeto(envelope.data) ?? comoObjeto(envelope.Data);
  return interno ? listaDePassos(interno) : [];
}

/** Converte o payload do `trackingSteps` em passos legíveis. */
export function passosDetalhados(payload: unknown): PassoDetalhado[] {
  const passos: PassoDetalhado[] = [];
  for (const bruto of listaDePassos(payload)) {
    const passo = comoObjeto(bruto);
    if (!passo) continue;
    const codigo = normalizeCode(
      (passo.stepCode ?? passo.StepCode ?? passo.code) as
        | string
        | number
        | null,
    );
    if (codigo === "") continue;
    const dataCompleta = texto(passo.date) ?? texto(passo.Date) ?? "";
    const data = dataCompleta.slice(0, 10);
    const hora =
      texto(passo.time) ??
      texto(passo.Time) ??
      (dataCompleta.length >= 16 ? dataCompleta.slice(11, 16) : "");
    const tipoUnidade =
      texto(passo.typeUnity) ?? texto(passo.TypeUnity) ?? texto(passo.unitType);
    passos.push({
      codigo,
      fase: phaseFromStepCode(codigo),
      tipoUnidade,
      tipoUnidadeRotulo:
        tipoUnidade !== null ? (TYPE_UNITY_LABELS[tipoUnidade] ?? null) : null,
      unidade: texto(passo.unity) ?? texto(passo.Unity) ?? texto(passo.branch),
      cidade: texto(passo.city) ?? texto(passo.City),
      uf: texto(passo.state) ?? texto(passo.State) ?? texto(passo.UF),
      data,
      hora,
      descricao:
        texto(passo.description) ??
        texto(passo.Description) ??
        `Passo ${codigo}`,
    });
  }
  return passos;
}

/**
 * Vale a pena pedir os passos? Envio parado em exceção ou que mudou de fase
 * ganha o detalhe da malha; envio sem novidade gasta cota da RTE sem
 * acrescentar nada.
 */
export function precisaDosPassos(opcoes: {
  emExcecao: boolean;
  houveMudanca: boolean;
}): boolean {
  return opcoes.emExcecao || opcoes.houveMudanca;
}

/** Data ISO do passo (a RTE manda `date` com hora ou só a data). */
function dataIsoDoPasso(data: string, hora: string): string | null {
  if (data === "") return null;
  const h = hora === "" ? "00:00" : hora;
  const parseado = Date.parse(`${data}T${h}:00-03:00`);
  return Number.isFinite(parseado) ? new Date(parseado).toISOString() : null;
}

/**
 * Passo -> linha de `eventos_rastreio`. A `fonte` separa o sistema de passos do
 * sistema de eventos, e `codigo_original` guarda o `StepCode` cru.
 */
export function passosParaLinhas(
  envioId: string,
  payload: unknown,
  fonte = "rodonaves-steps",
): LinhaEventoRastreio[] {
  const linhas: LinhaEventoRastreio[] = [];
  for (const passo of passosDetalhados(payload)) {
    const ocorridoEm = dataIsoDoPasso(passo.data, passo.hora);
    if (ocorridoEm === null) continue;
    const unidade = passo.unidade ?? passo.cidade ?? null;
    linhas.push({
      envio_id: envioId,
      ocorrido_em: ocorridoEm,
      codigo_original: passo.codigo,
      codigo_normalizado: passo.codigo,
      fase: passo.fase,
      descricao: unidade ? `${passo.descricao} · ${unidade}` : passo.descricao,
      motivo: null,
      fonte,
      raw: { ...passo },
    });
  }
  return linhas;
}
