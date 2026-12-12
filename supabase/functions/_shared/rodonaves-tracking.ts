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
  /** Código exatamente como a RTE enviou (o normalizado perde zeros à esquerda). */
  readonly codigoOriginal?: string | null;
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

/** Campo textual: `null` quando vazio, para o `??` do chamador funcionar. */
function texto(bruto: unknown): string | null {
  if (bruto === null || bruto === undefined) return null;
  const valor = String(bruto).trim();
  return valor === "" ? null : valor;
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
        codigoOriginal: (() => {
          const bruto = campo(evento, "eventCode") ?? campo(evento, "procedaCode");
          return typeof bruto === "string" || typeof bruto === "number"
            ? String(bruto)
            : null;
        })(),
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
/**
 * Etapa 053 — busca pela chave da NF-e.
 *
 * O rastreio unitario nao pode depender do numero da NF sozinho: a RTE aceita
 * quatro identificadores e a ordem abaixo e a da especificacao. Pedido sem
 * nenhum deles e recusado antes da chamada — consulta vazia parece "sem
 * movimento", o que esconde pedido errado.
 */
export type TipoIdentificadorRastreio =
  | "invoiceKey"
  | "protocolNumber"
  | "cTeNumber"
  | "nfNumero";

export interface IdentificadorRastreio {
  readonly tipo: TipoIdentificadorRastreio;
  readonly valor: string;
  readonly rotulo: string;
}

const ORDEM_IDENTIFICADORES: readonly {
  tipo: TipoIdentificadorRastreio;
  rotulo: string;
}[] = [
  { tipo: "invoiceKey", rotulo: "chave da NF-e" },
  { tipo: "protocolNumber", rotulo: "protocolo da cotacao" },
  { tipo: "cTeNumber", rotulo: "CT-e" },
  { tipo: "nfNumero", rotulo: "numero da NF" },
];

/** Identificadores que o pedido realmente tem, na ordem de tentativa da RTE. */
export function identificadoresDeRastreio(
  params: Record<string, unknown>,
): IdentificadorRastreio[] {
  const encontrados: IdentificadorRastreio[] = [];
  for (const { tipo, rotulo } of ORDEM_IDENTIFICADORES) {
    const bruto = params[tipo];
    if (bruto === null || bruto === undefined) continue;
    const valor = String(bruto).trim();
    if (valor === "") continue;
    encontrados.push({ tipo, valor, rotulo });
  }
  return encontrados;
}

/** Ultimos 4 caracteres — a chave da NF-e inteira nunca vai para log ou tela. */
export function mascararIdentificador(identificador: IdentificadorRastreio): string {
  return identificador.valor.length <= 4
    ? identificador.valor
    : `…${identificador.valor.slice(-4)}`;
}

export interface BaseDeRastreio {
  readonly taxIdRegistration?: string;
  readonly isCustomerPortal?: boolean;
}

/** Traduz os identificadores para os parametros da API de rastreio. */
export function parametrosDeRastreio(
  identificadores: readonly IdentificadorRastreio[],
  base: BaseDeRastreio = {},
): Record<string, unknown> {
  const params: Record<string, unknown> = {
    taxIdRegistration: base.taxIdRegistration,
    isCustomerPortal: base.isCustomerPortal,
  };
  for (const { tipo, valor } of identificadores) {
    if (tipo === "nfNumero") {
      params.invoiceNumber = valor;
    } else if (tipo === "cTeNumber") {
      const numero = Number(valor);
      params.cTeNumber = Number.isFinite(numero) ? numero : undefined;
    } else {
      params[tipo] = valor;
    }
  }
  return params;
}

export interface ResultadoDaCadeia<T> {
  readonly resultado: T;
  /** Identificador que trouxe eventos; `null` quando o grupo inteiro trouxe. */
  readonly usado: IdentificadorRastreio | null;
  readonly tentativas: number;
}

/**
 * Consulta o grupo inteiro primeiro (uma chamada no caso feliz) e so cai na
 * tentativa individual — na ordem da especificacao — quando o grupo volta sem
 * eventos. Cada tentativa extra e uma chamada real a transportadora.
 */
export async function rastrearComCadeia<T>(
  identificadores: readonly IdentificadorRastreio[],
  consultar: (grupo: readonly IdentificadorRastreio[]) => Promise<T>,
  temEventos: (resultado: T) => boolean,
): Promise<ResultadoDaCadeia<T>> {
  const grupo = await consultar(identificadores);
  let tentativas = 1;
  if (temEventos(grupo) || identificadores.length < 2) {
    return { resultado: grupo, usado: null, tentativas };
  }
  let ultimo = grupo;
  for (const individual of identificadores) {
    ultimo = await consultar([individual]);
    tentativas++;
    if (temEventos(ultimo)) {
      return { resultado: ultimo, usado: individual, tentativas };
    }
  }
  return { resultado: ultimo, usado: null, tentativas };
}
/**
 * Etapa 051 — trilha persistida do rastreio.
 *
 * `eventos_rastreio` (etapa 015) nasceu particionada e nunca recebeu escrita:
 * ate aqui o sync so atualizava `entregas.status` e `ocorrencias`, entao o
 * historico de fases nao existia e a comparacao entre transportadoras (R16)
 * ficava sem dado. A conversao fica aqui, pura, para o contrato de escrita
 * ser testavel sem banco.
 */
function dataIsoDeEvento(texto: string | null): string | null {
  if (texto === null || texto === "") return null;
  const limpo = texto.trim();
  if (limpo === "") return null;
  // A RTE é brasileira e manda data local sem fuso: interpretar como UTC
  // deslocaria a trilha em 3 horas e jogaria evento de fim de madrugada para
  // a partição do mês anterior.
  const semFuso = /^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/;
  const comFuso = /(?:Z|[+-]\d{2}:?\d{2})$/i;
  if (semFuso.test(limpo)) {
    const comHora = /\d{2}:\d{2}/.test(limpo) ? limpo.replace(" ", "T") : `${limpo}T00:00:00`;
    const parseado = Date.parse(`${comHora}-03:00`);
    return Number.isFinite(parseado) ? new Date(parseado).toISOString() : null;
  }
  if (comFuso.test(limpo)) {
    const direto = Date.parse(limpo);
    return Number.isFinite(direto) ? new Date(direto).toISOString() : null;
  }
  const br = /^(\d{2})\/(\d{2})\/(\d{4})(?:[ T](\d{2}):(\d{2}))?/.exec(limpo);
  if (!br) return null;
  const [, dia, mes, ano, hora = "00", minuto = "00"] = br;
  const parseado = Date.parse(`${ano}-${mes}-${dia}T${hora}:${minuto}:00-03:00`);
  return Number.isFinite(parseado) ? new Date(parseado).toISOString() : null;
}

/** Linha pronta para upsert em `eventos_rastreio`. */
export interface LinhaEventoRastreio {
  readonly envio_id: string;
  readonly ocorrido_em: string;
  readonly codigo_original: string;
  readonly codigo_normalizado: string;
  readonly fase: string;
  readonly descricao: string | null;
  readonly motivo: string | null;
  readonly fonte: string;
  readonly raw: Record<string, unknown>;
}

/**
 * Evento do rastreio -> linha de `eventos_rastreio`.
 * Sem data ou sem codigo a linha e descartada: a particao depende de
 * `ocorrido_em` e a unicidade depende do codigo.
 */
export function eventoParaLinha(
  envioId: string,
  evento: EventoRastreio,
  fonte = "rodonaves-tracking",
): LinhaEventoRastreio | null {
  const codigo = (evento.codigoOriginal ?? evento.evento.rawCode).trim();
  const ocorridoEm = dataIsoDeEvento(evento.evento.date ?? evento.data);
  if (codigo === "" || ocorridoEm === null) return null;
  return {
    envio_id: envioId,
    ocorrido_em: ocorridoEm,
    codigo_original: codigo,
    codigo_normalizado: evento.evento.rawCode.trim(),
    fase: evento.evento.phase,
    descricao: evento.descricao ?? evento.evento.label,
    motivo: evento.evento.exception,
    fonte,
    raw: { ...evento.evento },
  };
}

/** Linhas do payload inteiro, descartando o que nao tem data/codigo. */
export function linhasDeEventos(
  envioId: string,
  payload: unknown,
  dicionario: DicionarioCodigos = DICIONARIO_VAZIO,
  fonte = "rodonaves-tracking",
): LinhaEventoRastreio[] {
  return eventosOrdenados(payload, dicionario)
    .map((evento) => eventoParaLinha(envioId, evento, fonte))
    .filter((linha): linha is LinhaEventoRastreio => linha !== null);
}

/**
 * Etapa 059: excecoes que nao podem esperar a triagem normal. Extravio, avaria
 * e devolucao sao perda ou risco de perda da mercadoria — viram alerta.
 */
const EXCECOES_CRITICAS: ReadonlySet<string> = new Set([
  "extravio",
  "avaria",
  "devolucao",
]);

/**
 * Marca de ocorrencia critica. `ocorrencias` nao tem coluna de severidade (a
 * migration exigiria DDL); a marca vai em `acao_tomada`, campo que a triagem
 * ja exibe, para a ocorrencia nao se perder entre tentativas comuns.
 */
export const ACAO_OCORRENCIA_CRITICA =
  "ALERTA CRÍTICO · contatar transportadora no mesmo dia";

export function isCritico(
  excecao: string | null | undefined,
): boolean {
  if (!excecao) return false;
  return EXCECOES_CRITICAS.has(excecao);
}

/**
 * Etapa 061 — reagendamento de entrega.
 *
 * A RTE manda a nova data combinada e o motivo no proprio evento
 * (`NewDateSchedule` / `Reason`). Antes isso era lido e descartado: a nova data
 * so aparecia no pedido se alguem digitasse a mao.
 */
export interface Reagendamento {
  /** Quando a RTE registrou o reagendamento. */
  readonly ocorridoEm: string | null;
  /** Nova data combinada, em ISO. */
  readonly novaData: string | null;
  readonly motivo: string | null;
}

/** Reagendamentos do payload, do mais recente para o mais antigo. */
export function reagendamentosDosEventos(payload: unknown): Reagendamento[] {
  const reagendamentos: Reagendamento[] = [];
  const crus = eventosCrus(payload)
    .map((evento, indice) => ({ evento, indice, epoch: epochDoEvento(evento) }))
    .sort((a, b) => b.epoch - a.epoch || b.indice - a.indice);
  for (const { evento } of crus) {
    const novaData = dataIsoDeEvento(
      texto(campo(evento, "newDateSchedule")) ??
        texto(campo(evento, "newDate")) ??
        texto(campo(evento, "rescheduledDate")),
    );
    if (novaData === null) continue;
    reagendamentos.push({
      ocorridoEm: dataIsoDeEvento(
        texto(campo(evento, "date")) ?? texto(campo(evento, "occurrenceDate")),
      ),
      novaData,
      motivo: texto(campo(evento, "reason")) ??
        texto(campo(evento, "justification")),
    });
  }
  return reagendamentos;
}

/**
 * Etapa 062 — NF recusada.
 *
 * A RTE devolve `RefusedInvoice` no evento de recusa com o numero da NF que o
 * destinatario recusou. Sem ler esse campo a recusa chegava como ocorrencia
 * generica: nao se sabia qual nota voltaria e o vendedor so descobria depois.
 */
export interface RecusaDeNf {
  /** Numero da NF recusada, como a RTE mandou. */
  readonly nf: string;
  /** Quando a recusa foi registrada. */
  readonly ocorridoEm: string | null;
  readonly motivo: string | null;
}

/** Recusas de NF do payload, da mais recente para a mais antiga. */
export function recusasDeNf(payload: unknown): RecusaDeNf[] {
  const recusas: RecusaDeNf[] = [];
  const crus = eventosCrus(payload)
    .map((evento, indice) => ({ evento, indice, epoch: epochDoEvento(evento) }))
    .sort((a, b) => b.epoch - a.epoch || b.indice - a.indice);
  for (const { evento } of crus) {
    const nf = texto(campo(evento, "refusedInvoice"));
    if (nf === null) continue;
    recusas.push({
      nf,
      ocorridoEm: dataIsoDeEvento(
        texto(campo(evento, "date")) ?? texto(campo(evento, "occurrenceDate")),
      ),
      motivo: texto(campo(evento, "reason")) ??
        texto(campo(evento, "description")),
    });
  }
  return recusas;
}
