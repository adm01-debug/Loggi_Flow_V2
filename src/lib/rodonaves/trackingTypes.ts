/**
 * Tipo do rastreio Rodonaves do lado da tela (spec 1.27.3).
 *
 * O spec v3 devolve `events[]` em camelCase; a resposta antiga tinha `Events[]`
 * / `Tracking[]` em PascalCase. O edge normaliza para os tres nomes, para que
 * chamadas antigas continuem funcionando, e a tela le sempre pelo mesmo helper
 * em vez de assumir um nome de campo.
 */

/** Um evento da linha do tempo, ja normalizado para exibicao. */
export interface EventoTimeline {
  /** Codigo bruto da ocorrencia na RTE (`eventCode`/`procedaCode`). */
  codigo: string | null;
  /** Texto que a propria RTE enviou; cai para o codigo quando falta. */
  descricao: string;
  /** Data em `AAAA-MM-DD` (vazio quando o evento nao trouxe data). */
  data: string;
  /** Hora em `HH:MM`. */
  hora: string;
  cidade: string | null;
  uf: string | null;
  filial: string | null;
}

/** Resposta de `/api/v1/tracking` no formato canonico do spec. */
export interface TrackingResponse {
  success?: boolean;
  protocolNumber?: string | null;
  nfNumero?: string | null;
  nfSerie?: string | null;
  events: EventoTimeline[];
  /** `true` quando o gateway respondeu 204 ou sem corpo. */
  vazio: boolean;
}

function texto(v: unknown): string | null {
  if (typeof v === "string" && v.trim() !== "") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

/** Lista de eventos do payload, aceitando os tres nomes conhecidos. */
function listaDeEventos(corpo: Record<string, unknown>): unknown[] {
  for (const chave of ["events", "Events", "Tracking"]) {
    const valor = corpo[chave];
    if (Array.isArray(valor)) return valor;
  }
  return [];
}

function comoObjeto(payload: unknown): Record<string, unknown> | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }
  return payload as Record<string, unknown>;
}

function normalizaEvento(bruto: unknown): EventoTimeline | null {
  const ev = comoObjeto(bruto);
  if (!ev) return null;

  const codigo =
    texto(ev.eventCode) ??
    texto(ev.procedaCode) ??
    texto(ev.CodigoOcorrencia) ??
    texto(ev.EventCode);

  const descricao =
    texto(ev.description) ??
    texto(ev.DescricaoOcorrencia) ??
    texto(ev.Description) ??
    (codigo ? `Codigo ${codigo}` : "Evento sem descricao");

  const dataCompleta =
    texto(ev.date) ?? texto(ev.eventDate) ?? texto(ev.EventDate);
  const data = dataCompleta ? dataCompleta.slice(0, 10) : "";
  const hora =
    texto(ev.time) ??
    texto(ev.HoraOcorrencia) ??
    texto(ev.eventTime) ??
    texto(ev.EventTime) ??
    (dataCompleta && dataCompleta.length >= 16 ? dataCompleta.slice(11, 16) : "");

  return {
    codigo,
    descricao,
    data,
    hora,
    cidade: texto(ev.city) ?? texto(ev.Cidade),
    uf: texto(ev.state) ?? texto(ev.UF),
    filial: texto(ev.branch) ?? texto(ev.Filial),
  };
}

/**
 * Normaliza o rastreio para a linha do tempo da tela.
 *
 * Aceita o envelope do edge (`{ success, data }`), o registro de rastreio
 * (`{ events }` / `{ Events }` / `{ Tracking }`) ou a lista solta de eventos.
 * Payload nulo/vazio devolve `events: []` e `vazio: true` — o 204 nao e erro.
 */
export function eventosDoRastreio(payload: unknown): TrackingResponse {
  if (Array.isArray(payload)) {
    const lista = payload
      .map(normalizaEvento)
      .filter((ev): ev is EventoTimeline => ev !== null);
    return { events: lista, vazio: lista.length === 0 };
  }

  const envelope = comoObjeto(payload);
  if (!envelope) {
    return { events: [], vazio: true };
  }

  const interno = comoObjeto(envelope.data) ?? comoObjeto(envelope.Data) ?? envelope;

  const brutos = listaDeEventos(interno);

  const events = brutos
    .map(normalizaEvento)
    .filter((ev): ev is EventoTimeline => ev !== null);

  return {
    protocolNumber: texto(interno.protocolNumber) ?? texto(interno.ProtocolNumber),
    nfNumero: texto(interno.nfNumero) ?? texto(interno.NfNumero),
    nfSerie: texto(interno.nfSerie) ?? texto(interno.NfSerie),
    events,
    vazio: events.length === 0,
  };
}

/** `true` quando nao ha evento para exibir (204, corpo vazio ou sem eventos). */
export function rastreioSemEventos(payload: unknown): boolean {
  return eventosDoRastreio(payload).vazio;
}