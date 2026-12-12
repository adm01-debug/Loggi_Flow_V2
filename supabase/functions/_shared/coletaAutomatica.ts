/**
 * Etapa 077 — coleta automatica pos-faturamento.
 *
 * Pedido faturado ate a hora de corte sai na proxima data util; depois do corte
 * vai para a data util seguinte. A regra e pura de proposito: a edge roda em
 * UTC, entao quem chama passa a data ja convertida para o fuso da operacao.
 */

export const HORA_DE_CORTE_PADRAO = 15;

function ehDiaUtil(data: Date): boolean {
  const dia = data.getDay();
  return dia !== 0 && dia !== 6;
}

function somarDias(data: Date, dias: number): Date {
  const copia = new Date(data.getTime());
  copia.setDate(copia.getDate() + dias);
  return copia;
}

function paraIso(data: Date): string {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${data.getFullYear()}-${mes}-${dia}`;
}

/** Proxima data util de coleta (YYYY-MM-DD), contada a partir de `agora`. */
export function proximaDataDeColeta(
  agora: Date,
  horaCorte: number = HORA_DE_CORTE_PADRAO,
): string {
  if (!(agora instanceof Date) || Number.isNaN(agora.getTime())) {
    throw new TypeError("Informe uma data valida para calcular a proxima coleta");
  }
  const dias = agora.getHours() < horaCorte ? 1 : 2;
  let candidata = somarDias(agora, dias);
  while (!ehDiaUtil(candidata)) {
    candidata = somarDias(candidata, 1);
  }
  return paraIso(candidata);
}

export type DecisaoDeColeta =
  | { agendar: true; data: string; motivo: "antes_do_corte" | "depois_do_corte" }
  | { agendar: false; motivo: "sem_nota_fiscal" };

export interface FaturamentoParaColeta {
  agora: Date;
  horaCorte?: number;
  /** Chave da NF-e vinculada a cotacao; vazio/null = ainda nao faturado. */
  notaFiscal?: string | null;
}

/** Decide se o pedido faturado ja pode gerar coleta e para qual data. */
export function decidirColetaAposFaturamento({
  agora,
  horaCorte = HORA_DE_CORTE_PADRAO,
  notaFiscal,
}: FaturamentoParaColeta): DecisaoDeColeta {
  if (!notaFiscal || String(notaFiscal).trim() === "") {
    return { agendar: false, motivo: "sem_nota_fiscal" };
  }
  return {
    agendar: true,
    data: proximaDataDeColeta(agora, horaCorte),
    motivo: agora.getHours() < horaCorte ? "antes_do_corte" : "depois_do_corte",
  };
}

export interface PedidoFaturado {
  data: string;
  remetenteDocumento: string;
  remetenteNome?: string;
  volumes: number;
  pesoKg?: number;
}

export interface ColetaAgrupada {
  data: string;
  remetenteDocumento: string;
  remetenteNome: string | null;
  volumes: number;
  pesoKg: number;
  pedidos: number;
}

/**
 * Agrupa pedidos faturados do mesmo dia e remetente em uma unica coleta —
 * a RTE aceita uma coleta por remetente/data, nao uma por pedido.
 */
export function agruparPedidosEmColetas(
  pedidos: readonly PedidoFaturado[],
): ColetaAgrupada[] {
  const grupos = new Map<string, ColetaAgrupada>();
  for (const pedido of pedidos) {
    const data = String(pedido.data ?? "").trim();
    const documento = String(pedido.remetenteDocumento ?? "").trim();
    if (data === "" || documento === "") continue;
    const chave = `${data}|${documento}`;
    const atual = grupos.get(chave);
    if (atual) {
      atual.volumes += Math.max(0, Number(pedido.volumes) || 0);
      atual.pesoKg += Math.max(0, Number(pedido.pesoKg) || 0);
      atual.pedidos += 1;
      continue;
    }
    grupos.set(chave, {
      data,
      remetenteDocumento: documento,
      remetenteNome: pedido.remetenteNome?.trim() || null,
      volumes: Math.max(0, Number(pedido.volumes) || 0),
      pesoKg: Math.max(0, Number(pedido.pesoKg) || 0),
      pedidos: 1,
    });
  }
  return [...grupos.values()].sort(
    (a, b) =>
      a.data.localeCompare(b.data) ||
      a.remetenteDocumento.localeCompare(b.remetenteDocumento),
  );
}

export type ModoDeAprovacao = "automatica" | "confirmar";

/** Configuracao de aprovacao do operador; padrao e confirmar (seguro). */
export function modoDeAprovacao(valor: string | null | undefined): ModoDeAprovacao {
  return String(valor ?? "").trim().toLowerCase() === "automatica"
    ? "automatica"
    : "confirmar";
}
