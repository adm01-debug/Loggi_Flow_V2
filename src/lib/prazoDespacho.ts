/**
 * Despacho-limite vindo do Champions (`pedido.prazo_iniciado` -> `despacho.data_confirmada`).
 * O operador confirma ou ajusta a data; o ajuste exige um motivo de uma lista fechada,
 * porque o contrato publica `motivo_codigo`, nunca texto livre.
 */

/** Motivos aceitos no ajuste do despacho-limite (`despacho.data_confirmada.motivo_codigo`). */
export const MOTIVOS_AJUSTE_DESPACHO = [
  { codigo: "capacidade_operacional", label: "Capacidade operacional" },
  { codigo: "falta_estoque", label: "Falta de estoque" },
  { codigo: "atraso_fornecedor", label: "Atraso do fornecedor" },
  { codigo: "ajuste_transportadora", label: "Ajuste da transportadora" },
  { codigo: "solicitacao_cliente", label: "Solicitação do cliente" },
] as const;

export interface PrazoDaEntrega {
  despacho_limite?: string | null;
  despacho_limite_sugerido?: string | null;
  despacho_limite_confirmado_em?: string | null;
  despacho_limite_motivo?: string | null;
  entrega_prometida_ate?: string | null;
  prazo_iniciado_em?: string | null;
  prioridade_prazo?: string | null;
  dias_uteis_prometidos?: number | null;
}

export type SituacaoPrazo = "sem_prazo" | "pendente" | "confirmado" | "vencido";

/** Data de hoje no fuso local, só a parte AAAA-MM-DD. */
function hojeISO(): string {
  const agora = new Date();
  const local = new Date(agora.getTime() - agora.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

/**
 * Situação do despacho-limite da entrega. `vencido` só quando a data já passou e a
 * entrega ainda não saiu (status fora de `despachado`); uma entrega despachada no prazo
 * continua `confirmado`.
 */
export function situacaoPrazo(
  entrega: PrazoDaEntrega | null | undefined,
  statusAtual?: string | null,
): SituacaoPrazo {
  if (
    !entrega ||
    (!entrega.despacho_limite && !entrega.despacho_limite_sugerido)
  ) {
    return "sem_prazo";
  }
  if (!entrega.despacho_limite_confirmado_em) return "pendente";
  const limite = entrega.despacho_limite ?? entrega.despacho_limite_sugerido;
  if (!limite) return "pendente";
  if (statusAtual !== "despachado" && limite < hojeISO()) return "vencido";
  return "confirmado";
}

/** Rótulo curto da situação, para badge e tooltip. */
export const ROTULO_SITUACAO_PRAZO: Record<SituacaoPrazo, string> = {
  sem_prazo: "Sem prazo do pedido",
  pendente: "Despacho-limite a confirmar",
  confirmado: "Despacho-limite confirmado",
  vencido: "Despacho-limite vencido",
};

/**
 * Ajuste em relação ao sugerido? Usado para exigir o motivo antes de chamar a RPC:
 * o gatilho recusa o ajuste sem código (`ajuste_sem_motivo_codigo`).
 */
export function precisaMotivo(
  sugerido: string | null | undefined,
  escolhido: string,
): boolean {
  return !!sugerido && escolhido !== sugerido;
}
