/**
 * Dicionário de códigos de rastreio (etapa 016) aplicado ao normalizador.
 *
 * Etapa 027: o adaptador da Rodonaves usa o dicionário que está no banco
 * (`codigos_rastreio`) para decidir fase, categoria, severidade e rótulo de um
 * evento. `rodonaves-events.ts` continua sendo o fallback: quando a leitura do
 * banco falha, quando a transportadora não tem dicionário carregado ou quando o
 * código ainda não foi cadastrado, o mapa estático decide — então ligar o
 * dicionário não muda nada até alguém cadastrar código novo.
 *
 * Módulo puro: recebe as linhas já carregadas. Testável sem rede e sem Deno.
 */
import {
  EXCEPTION_LABELS,
  PHASE_LABELS,
  normalizeCode,
  normalizeRTEEvent,
  type RTEExceptionCategory,
  type RTENormalizedEvent,
  type RTERawEvent,
  type RTEPhase,
  type RTESeverity,
} from "./rodonaves-events.ts";

/** Sistemas de origem aceitos por `codigos_rastreio`. */
export type SistemaCodigo = "event" | "step" | "proceda" | "proprio";

/** Uma linha de `codigos_rastreio`, como o PostgREST devolve. */
export interface LinhaCodigoRastreio {
  readonly transportadora: string;
  readonly sistema: SistemaCodigo;
  readonly codigo: string;
  readonly fase?: string | null;
  readonly categoria?: string | null;
  readonly severidade?: string | null;
  readonly rotulo?: string | null;
  readonly conhecido?: boolean | null;
}

/** Dicionário pronto para consulta por (sistema, código). */
export interface DicionarioCodigos {
  readonly tamanho: number;
  readonly porChave: ReadonlyMap<string, LinhaCodigoRastreio>;
}

/** Resultado da classificação: o evento canônico e a procedência da decisão. */
export interface EventoClassificado {
  readonly evento: RTENormalizedEvent;
  /** `false` = código visto mas não classificado; vai para a tela de pendências. */
  readonly conhecido: boolean;
  readonly fonte: "dicionario" | "estatico" | "desconhecido";
}

export const DICIONARIO_VAZIO: DicionarioCodigos = {
  tamanho: 0,
  porChave: new Map(),
};

const SISTEMAS = new Set<string>(["event", "step", "proceda", "proprio"]);
const FASES = new Set<string>(Object.keys(PHASE_LABELS));
const CATEGORIAS = new Set<string>(Object.keys(EXCEPTION_LABELS));
const SEVERIDADES = new Set<string>(["info", "atencao", "critico"]);

function chave(sistema: string, codigo: string): string {
  return `${sistema}:${codigo}`;
}

function faseValida(valor: string | null | undefined): RTEPhase | null {
  return valor && FASES.has(valor) ? (valor as RTEPhase) : null;
}

function categoriaValida(
  valor: string | null | undefined,
): RTEExceptionCategory | null {
  return valor && CATEGORIAS.has(valor)
    ? (valor as RTEExceptionCategory)
    : null;
}

function severidadeValida(valor: string | null | undefined): RTESeverity | null {
  return valor && SEVERIDADES.has(valor) ? (valor as RTESeverity) : null;
}

function rotuloLimpo(valor: string | null | undefined): string | null {
  const texto = valor?.trim();
  return texto && texto.length > 0 ? texto : null;
}

/**
 * Indexa as linhas do banco. Sem `transportadora`, todas entram — nesse caso o
 * dicionário mistura transportadoras e só deve ser usado em teste.
 * Linhas com sistema inválido ou código vazio são descartadas em silêncio: elas
 * não podem derrubar o rastreio de um envio real.
 */
export function criarDicionario(
  linhas: readonly LinhaCodigoRastreio[] | null | undefined,
  transportadora?: string,
): DicionarioCodigos {
  const porChave = new Map<string, LinhaCodigoRastreio>();
  for (const linha of linhas ?? []) {
    if (!linha) continue;
    if (transportadora && linha.transportadora !== transportadora) continue;
    if (!SISTEMAS.has(linha.sistema)) continue;
    const codigo = normalizeCode(linha.codigo);
    if (codigo === "") continue;
    porChave.set(chave(linha.sistema, codigo), {
      ...linha,
      codigo,
    });
  }
  return { tamanho: porChave.size, porChave };
}

/** Linha do dicionário para o par (sistema, código), já normalizando o código. */
export function consultarCodigo(
  dicionario: DicionarioCodigos,
  sistema: SistemaCodigo,
  codigo: unknown,
): LinhaCodigoRastreio | null {
  const normalizado = normalizeCode(codigo as string | number | null | undefined);
  if (normalizado === "") return null;
  return dicionario.porChave.get(chave(sistema, normalizado)) ?? null;
}

/**
 * Classifica um evento cru usando o dicionário e cai no mapa estático no que o
 * banco não cobrir. Com `DICIONARIO_VAZIO` o resultado é idêntico ao de
 * `normalizeRTEEvent` — é o que garante que ligar o dicionário é aditivo.
 */
export function classificarEvento(
  dicionario: DicionarioCodigos,
  raw: RTERawEvent,
): EventoClassificado {
  const base = normalizeRTEEvent(raw);
  const isStep = raw.system === "step";

  const principal = consultarCodigo(
    dicionario,
    isStep ? "step" : "event",
    isStep ? raw.stepCode : raw.eventCode,
  );
  const proceda = isStep
    ? null
    : consultarCodigo(dicionario, "proceda", raw.procedaCode);

  if (!principal && !proceda) {
    const conhecido = base.phase !== "desconhecido" || base.exception !== null;
    return {
      evento: base,
      conhecido,
      fonte: conhecido ? "estatico" : "desconhecido",
    };
  }

  // Linha de `proceda` existente manda na exceção: categoria nula = operacional.
  const exception = proceda
    ? categoriaValida(proceda.categoria)
    : base.exception;

  const phase = faseValida(principal?.fase) ?? base.phase;

  const severidade =
    (exception !== null
      ? severidadeValida(proceda?.severidade)
      : severidadeValida(principal?.severidade)) ?? base.severity;

  const descricao = raw.description?.trim();
  const rotuloDoBanco =
    exception !== null ? rotuloLimpo(proceda?.rotulo) : rotuloLimpo(principal?.rotulo);

  let label: string;
  if (exception !== null) {
    label = rotuloDoBanco ?? EXCEPTION_LABELS[exception];
  } else if (descricao && descricao.length > 0) {
    label = descricao;
  } else {
    label = rotuloDoBanco ?? PHASE_LABELS[phase];
  }

  const linhas = [principal, proceda].filter(
    (linha): linha is LinhaCodigoRastreio => linha !== null,
  );
  const marcadoDesconhecido = linhas.some((linha) => linha.conhecido === false);
  const conhecido =
    !marcadoDesconhecido && (phase !== "desconhecido" || exception !== null);

  return {
    evento: {
      system: base.system,
      phase,
      exception,
      severity: severidade,
      isFinal: phase === "entregue" && exception === null,
      label,
      rawCode: base.rawCode,
      date: base.date,
    },
    conhecido,
    fonte: conhecido ? "dicionario" : "desconhecido",
  };
}

/** Códigos cadastrados como pendentes (`conhecido = false`), por código. */
export function codigosPendentes(
  dicionario: DicionarioCodigos,
): LinhaCodigoRastreio[] {
  return [...dicionario.porChave.values()]
    .filter((linha) => linha.conhecido === false)
    .sort(
      (a, b) =>
        a.sistema.localeCompare(b.sistema) || a.codigo.localeCompare(b.codigo),
    );
}