/**
 * Leitura do rastreio Rodonaves v3 (`/api/v1/tracking`, spec 1.27.3).
 *
 * O spec devolve `events[]` em camelCase (`eventCode`, `procedaCode`, `date`);
 * o código antigo lia `Events[0]` em PascalCase e pegava o primeiro item do
 * array, então a sincronização podia gravar o status do evento mais antigo.
 * Aqui os eventos são ordenados por data e o status vem do dicionário
 * canônico (`rodonaves-events.ts`), não de faixas numéricas soltas.
 */
import {
  DICIONARIO_VAZIO,
  classificarEvento,
  consultarCodigo,
  type DicionarioCodigos,
} from "./carrierDicionarioCodigos.ts";
import {
  exceptionFromProcedaCode,
  normalizeCode,
  normalizeRTEEvent,
  phaseFromEventCode,
  type RTENormalizedEvent,
  type RTERawCode,
} from "./rodonaves-events.ts";
/** Status de entrega que a sincronização pode devolver. */
export type StatusSincronizado =
  | "em_transito"
  | "saiu_entrega"
  | "entregue"
  | "ocorrencia";

/** Evento do rastreio com o texto que a própria RTE enviou. */
export interface EventoRastreio {
  readonly evento: RTENormalizedEvent;
  readonly descricao: string | null;
  readonly data: string | null;
}

/** Primeiro registro com eventos de um payload unitário ou de lote. */
function primeiroRegistro(
  payload: unknown,
): Record<string, unknown> | undefined {
  if (Array.isArray(payload)) {
    return (payload[0] as Record<string, unknown> | undefined) ?? undefined;
  }
  if (payload && typeof payload === "object") {
    const corpo = payload as Record<string, unknown>;
    const lista = corpo.Data ?? corpo.data;
    if (Array.isArray(lista) && lista.length > 0) {
      return lista[0] as Record<string, unknown>;
    }
    return corpo;
  }
  return undefined;
}

/** Lista crua de eventos, aceitando `events` (spec) e `Events` (legado). */
export function eventosCrus(payload: unknown): Record<string, unknown>[] {
  const registro = primeiroRegistro(payload);
  const lista = registro?.events ?? registro?.Events;
  return Array.isArray(lista) ? (lista as Record<string, unknown>[]) : [];
}

function campo(evento: Record<string, unknown>, camel: string): unknown {
  return evento[camel] ?? evento[camel.charAt(0).toUpperCase() + camel.slice(1)];
}

/** Converte `date`/`Date`/`occurrenceDate` em epoch; sem data vai para o fim. */
function epochDoEvento(evento: Record<string, unknown>): number {
  const bruto = campo(evento, "date") ?? campo(evento, "occurrenceDate") ?? "";
  const texto = String(bruto).trim();
  if (texto === "") return 0;
  const direto = Date.parse(texto);
  if (Number.isFinite(direto)) return direto;
  // "19/06/2026 08:00" (formato do portal) → ISO.
  const br = /^(\d{2})\/(\d{2})\/(\d{4})(?:[ T](\d{2}):(\d{2}))?/.exec(texto);
  if (!br) return 0;
  const [, dia, mes, ano, hora = "00", minuto = "00"] = br;
  return Date.parse(`${ano}-${mes}-${dia}T${hora}:${minuto}:00`);
}

/** Eventos normalizados, do mais recente para o mais antigo. */
export function eventosOrdenados(
  payload: unknown,
  dicionario: DicionarioCodigos = DICIONARIO_VAZIO,
): EventoRastreio[] {
  return eventosCrus(payload)
    .map((evento, indice) => ({ evento, indice, epoch: epochDoEvento(evento) }))
    .sort((a, b) => b.epoch - a.epoch || b.indice - a.indice)
    .map(({ evento }) => {
      const descricao = campo(evento, "description");
      const data = campo(evento, "date");
      return {
        evento: classificarEvento(dicionario, {
          system: "event",
          eventCode: campo(evento, "eventCode") as RTERawCode,
          procedaCode: campo(evento, "procedaCode") as RTERawCode,
          description: (descricao as string | null) ?? null,
          date: (data as string | null) ?? null,
        }).evento,
        descricao: typeof descricao === "string" ? descricao : null,
        data: typeof data === "string" ? data : null,
      };
    });
}

/** Último evento do rastreio (o de data mais recente), se houver. */
export function ultimoEvento(
  payload: unknown,
  dicionario: DicionarioCodigos = DICIONARIO_VAZIO,
): EventoRastreio | null {
  const ordenados = eventosOrdenados(payload, dicionario);
  return ordenados.length > 0 ? ordenados[0] : null;
}

/**
 * Códigos que o rastreio viu e ninguém classificou (nem banco, nem mapa
 * estático). O sync grava esses códigos em `codigos_rastreio` com
 * `conhecido = false` para eles aparecerem na tela de pendências em vez de o
 * envio ficar parado em "em trânsito" sem ninguém saber.
 */
export function codigosDesconhecidos(
  payload: unknown,
  dicionario: DicionarioCodigos = DICIONARIO_VAZIO,
): Array<{ sistema: "event" | "proceda"; codigo: string }> {
  const achados = new Map<string, { sistema: "event" | "proceda"; codigo: string }>();
  for (const evento of eventosCrus(payload)) {
    const eventCode = normalizeCode(campo(evento, "eventCode") as RTERawCode);
    if (
      eventCode !== "" &&
      consultarCodigo(dicionario, "event", eventCode) === null &&
      phaseFromEventCode(eventCode) === "desconhecido"
    ) {
      achados.set(`event:${eventCode}`, { sistema: "event", codigo: eventCode });
    }
    const procedaCode = normalizeCode(campo(evento, "procedaCode") as RTERawCode);
    if (
      procedaCode !== "" &&
      consultarCodigo(dicionario, "proceda", procedaCode) === null &&
      exceptionFromProcedaCode(procedaCode) === null
    ) {
      achados.set(`proceda:${procedaCode}`, {
        sistema: "proceda",
        codigo: procedaCode,
      });
    }
  }
  return [...achados.values()];
}

/**
 * Status interno da entrega para um evento.
 * Exceção vence a fase: extravio/avaria não pode aparecer como "em trânsito".
 * Fase desconhecida devolve `null` — quem chama mantém o status atual.
 */
export function statusDoEvento(
  entrada: EventoRastreio | RTENormalizedEvent | null,
): StatusSincronizado | null {
  if (!entrada) return null;
  const evento = "evento" in entrada ? entrada.evento : entrada;
  if (evento.exception !== null) return "ocorrencia";
  switch (evento.phase) {
    case "entregue":
      return "entregue";
    case "em_rota":
      return "saiu_entrega";
    case "coletado":
    case "transferencia":
    case "distribuicao":
    case "no_destino":
      return "em_transito";
    default:
      return null;
  }
}