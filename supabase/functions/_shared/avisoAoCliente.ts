/**
 * Mensagem ao CLIENTE final pela porta unica do Zapp.
 *
 * A porta unica (`external-send-message` do Zapp Web V2) endereca colaborador
 * (id/e-mail no DP) e grupo de trabalho — nao endereca cliente. Mensagem a
 * cliente tem regra propria e ainda nao tem contrato (mural 2026-12-15,
 * `TAREFA` do Zapp Web V2: conexao do vendedor, registro na conversa, dia util).
 * Ate esse contrato existir, aviso ao cliente falha fechado aqui.
 *
 * A trava e a flag `client_whatsapp_notices_enabled`: nasce AUSENTE, e flag
 * ausente conta como desligada. `whatsapp_notifications_enabled` sozinha nao
 * liga aviso ao cliente — ela liga o WhatsApp do sistema, nao o destinatario.
 */

/** Flag que autoriza enderecar o cliente final por esta porta. */
export const FLAG_AVISO_CLIENTE = "client_whatsapp_notices_enabled";

/**
 * Acoes da edge `whatsapp-notification` que enderecam o cliente final: o aviso
 * de prazo (`send_custom`, item [19] da coordenacao) e o reagendamento (Etapa
 * 061/166). As demais acoes seguem pelo canal que ja existia.
 */
export const ACOES_AO_CLIENTE: readonly string[] = [
  "send_custom",
  "send_reschedule_notice",
];

/** A acao endereca o cliente final? */
export function enderecaCliente(acao: string | null | undefined): boolean {
  return acao !== null && acao !== undefined && ACOES_AO_CLIENTE.includes(acao);
}

/** FNV-1a de 32 bits em hexadecimal: discriminador curto e estavel do texto. */
function hashDoTexto(texto: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < texto.length; i += 1) {
    hash ^= texto.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * `request_id` da porta unica: estavel para o mesmo fato (acao + referencia +
 * destino + texto), para que a retentativa do cron nao duplique a mensagem.
 * Texto diferente = situacao diferente (risco -> atraso) = id diferente, senao
 * a porta responderia `duplicate` e o aviso novo nunca sairia.
 */
export function requestIdEstavel(entrada: {
  acao: string;
  referencia?: string | null;
  template?: string | null;
  texto: string;
  indice?: number;
}): string {
  const referencia = (entrada.referencia ?? "").trim() || "sem-referencia";
  const template = (entrada.template ?? "").trim() || "sem-template";
  const indice = Number.isInteger(entrada.indice) ? entrada.indice : 0;
  const partes = [
    "loggi",
    entrada.acao,
    referencia,
    template,
    String(indice),
    hashDoTexto(entrada.texto),
  ];
  return partes.join(":").replace(/[^A-Za-z0-9:_-]/g, "-").slice(0, 120);
}
