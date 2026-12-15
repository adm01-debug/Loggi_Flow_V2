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
 * Flag que autoriza enderecar a transportadora (o contrato de mensagem a
 * cliente/transportadora ainda nao existe no Zapp; ausente = desligada).
 */
export const FLAG_AVISO_TRANSPORTADORA = "carrier_whatsapp_notices_enabled";

export type Destinatario = "cliente" | "transportadora" | "interno";

/** Acoes que, por desenho, enderecam sempre o cliente final. */
export const ACOES_AO_CLIENTE: readonly string[] = [
  "send_status_update",
  "send_status_marco",
  "send_delivery_notification",
  "send_delivery_receipt",
  "send_pickup_instructions",
  "send_collection_alert",
  "send_reschedule_notice",
];

/**
 * Quem a acao endereca. `send_custom` e o unico ambiguo: o mesmo nome serve ao
 * aviso de prazo ao cliente (`rodonaves-api`) e ao alerta de SLA do gestor
 * (`accuracy-meta-monitor`), que e interno — por isso o corpo declara
 * `destinatario`. Sem declaracao a acao e tratada como cliente (falha fechado).
 */
export function destinatarioDaAcao(
  acao: string | null | undefined,
  destinatario?: string | null,
): Destinatario {
  if (acao === "send_carrier_pickup_alert") return "transportadora";
  if (acao === "send_internal_alert") return "interno";
  if (acao === "send_custom") return destinatario === "interno" ? "interno" : "cliente";
  if (acao === "send_delay_alert" || acao === "send_normalization_alert") return "interno";
  if (acao !== null && acao !== undefined && ACOES_AO_CLIENTE.includes(acao)) return "cliente";
  return "interno";
}

/** A acao endereca o cliente final? */
export function enderecaCliente(
  acao: string | null | undefined,
  destinatario?: string | null,
): boolean {
  return destinatarioDaAcao(acao, destinatario) === "cliente";
}

/** A acao endereca a transportadora (nao e colaborador, nao e grupo)? */
export function enderecaTransportadora(acao: string | null | undefined): boolean {
  return destinatarioDaAcao(acao) === "transportadora";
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
 * Janela (dia comercial em Sao Paulo) que entra no `request_id` das acoes
 * recorrentes: com texto igual, o alerta de hoje nao pode ser suprimido pelo de
 * ontem (`duplicate`) nem se repetir a cada ciclo do cron.
 */
export function janelaDoDia(agora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
  return partes;
}

/**
 * `request_id` da porta unica: estavel para o mesmo fato (acao + referencia +
 * destino + texto), para que a retentativa do cron nao duplique a mensagem.
 * Texto diferente = situacao diferente (risco -> atraso) = id diferente, senao
 * a porta responderia `duplicate` e o aviso novo nunca sairia. Acoes recorrentes
 * somam a janela do dia (ver `janelaDoDia`).
 */
export function requestIdEstavel(entrada: {
  acao: string;
  referencia?: string | null;
  template?: string | null;
  texto: string;
  indice?: number;
  janela?: string | null;
}): string {
  const referencia = (entrada.referencia ?? "").trim() || "sem-referencia";
  const template = (entrada.template ?? "").trim() || "sem-template";
  const indice = Number.isInteger(entrada.indice) ? entrada.indice : 0;
  const janela = (entrada.janela ?? "").trim();
  const partes = [
    "loggi",
    entrada.acao,
    referencia,
    template,
    String(indice),
    janela === "" ? "-" : janela,
    hashDoTexto(entrada.texto),
  ];
  return partes.join(":").replace(/[^A-Za-z0-9:_-]/g, "-").slice(0, 120);
}
