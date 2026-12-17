/**
 * Etapa 173 item 1 — recusa ou devolução abre a logística reversa sozinha.
 *
 * A recusa (`ProcedaCode 3`) e a devolução (`ProcedaCode 11`, `StepCode` 25 e
 * 100–103) já viravam ocorrência e alerta, mas a mercadoria voltando não tinha
 * registro em `logistica_reversa`: alguém precisava abrir a solicitação à mão
 * depois de ler o rastreio. A tabela e a tela existem desde antes — faltava
 * quem escrevesse nela na origem.
 */

/** Códigos de passo da RTE que caracterizam devolução em curso. */
const CODIGOS_DEVOLUCAO: ReadonlySet<string> = new Set([
  "25",
  "100",
  "101",
  "102",
  "103",
]);

export interface SinaisReversa {
  /** Exceção canônica do evento (`recusa`, `devolucao`, ...). */
  readonly exception?: string | null;
  /** Código bruto do evento/passo respondido pela RTE. */
  readonly codigo?: string | number | null;
  /** NF recusada, quando o retorno traz `RefusedInvoice`. */
  readonly recusaNf?: string | null;
  /** Motivo informado pela transportadora. */
  readonly motivo?: string | null;
  /** Descrição legível do evento. */
  readonly descricao?: string | null;
}

function texto(valor: unknown): string | null {
  if (typeof valor === "string" && valor.trim() !== "") return valor.trim();
  if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
  return null;
}

/** Recusa ou devolução (por exceção ou pelo código do passo). */
export function precisaLogisticaReversa(sinais: SinaisReversa): boolean {
  if (
    sinais.exception === "recusa" ||
    sinais.exception === "devolucao"
  ) {
    return true;
  }
  const codigo = texto(sinais.codigo);
  return codigo !== null && CODIGOS_DEVOLUCAO.has(codigo);
}

/** Motivo gravado em `logistica_reversa.motivo` (a tela exibe este texto). */
export function motivoDaReversa(sinais: SinaisReversa): string {
  if (sinais.exception === "recusa" || texto(sinais.recusaNf) !== null) {
    return "Recusa do destinatário";
  }
  return "Devolução ao remetente";
}

/**
 * Devolução tem prioridade alta: a carga já voltou a circular e o estoque
 * precisa saber antes do reenvio. Recusa espera a triagem normal.
 */
export function prioridadeDaReversa(
  sinais: SinaisReversa,
): "alta" | "media" {
  return sinais.exception === "devolucao" ? "alta" : "media";
}

/**
 * Texto de `descricao_detalhada`: identificação do frete e da NF, motivo da
 * RTE e o evento de origem, para o operador não precisar abrir o rastreio.
 */
export function descricaoDaReversa(
  sinais: SinaisReversa,
  contexto: { numeroEntrega?: string | null; nf?: string | null } = {},
): string | null {
  const partes: string[] = [];
  const numero = texto(contexto.numeroEntrega);
  if (numero) partes.push(`Entrega ${numero}`);
  const nf = texto(contexto.nf) ?? texto(sinais.recusaNf);
  if (nf) partes.push(`NF ${nf}`);
  const motivo = texto(sinais.motivo);
  if (motivo) partes.push(motivo);
  const evento = texto(sinais.descricao);
  if (evento) partes.push(evento);
  return partes.length > 0 ? partes.join(" · ") : null;
}
