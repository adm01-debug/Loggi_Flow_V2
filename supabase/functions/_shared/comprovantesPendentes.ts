/**
 * Etapa 066: comprovante bloqueado pela RTE.
 *
 * A RTE responde `IsDeliveryReceiptBlocked` logo apos a entrega e libera o
 * comprovante alguns dias depois. O webhook desiste na primeira tentativa
 * (etapa 065), entao alguem precisa voltar: dentro da janela de 7 dias o envio
 * fica na fila de retentativa; passada a janela vira pendencia para o
 * operador — sem isso o comprovante some da operacao e a disputa chega sem
 * prova.
 */

/** Dias em que a retentativa automatica ainda vale a pena. */
export const JANELA_TENTATIVA_DIAS = 7;

/** Janela de busca: pendencia antiga da base nao e problema deste fluxo. */
export const JANELA_DE_BUSCA_DIAS = 60;

export interface EntregaSemComprovante {
  readonly id: string;
  readonly numero_entrega: string | null;
  readonly nf_remessa: string | null;
  readonly data_entrega_efetiva: string | null;
  readonly recebedor?: string | null;
  readonly clientes?: { razao_social: string | null } | { razao_social: string | null }[] | null;
}

export type SituacaoDoComprovante = "tentar" | "pendente";

export interface ClassificacaoDeComprovantes {
  readonly tentar: readonly EntregaSemComprovante[];
  readonly pendentes: readonly EntregaSemComprovante[];
}

/** Dias inteiros entre a data da entrega e hoje; `null` se a data nao serve. */
export function diasDesdeAData(dataIso: string | null, hoje: Date): number | null {
  if (!dataIso) return null;
  const data = new Date(dataIso);
  if (Number.isNaN(data.getTime())) return null;
  const dias = Math.floor((hoje.getTime() - data.getTime()) / 86_400_000);
  return dias < 0 ? 0 : dias;
}

export function situacaoDoComprovante(
  dataEntrega: string | null,
  hoje: Date,
): SituacaoDoComprovante {
  const dias = diasDesdeAData(dataEntrega, hoje);
  if (dias === null) return "tentar";
  return dias <= JANELA_TENTATIVA_DIAS ? "tentar" : "pendente";
}

/** Separa quem ainda pode ser tentado de quem ja virou pendencia. */
export function classificarSemComprovante(
  entregas: readonly EntregaSemComprovante[],
  hoje: Date,
): ClassificacaoDeComprovantes {
  const tentar: EntregaSemComprovante[] = [];
  const pendentes: EntregaSemComprovante[] = [];
  for (const entrega of entregas) {
    const situacao = situacaoDoComprovante(entrega.data_entrega_efetiva, hoje);
    if (situacao === "tentar") tentar.push(entrega);
    else pendentes.push(entrega);
  }
  return { tentar, pendentes };
}

/** Razao social do cliente quando o join veio como objeto ou lista. */
export function nomeDoCliente(entrega: EntregaSemComprovante): string | null {
  const cliente = entrega.clientes;
  if (!cliente) return null;
  if (Array.isArray(cliente)) return cliente[0]?.razao_social ?? null;
  return cliente.razao_social ?? null;
}

/** Texto curto da pendencia, usado no painel. */
export function descricaoDaPendencia(
  entrega: EntregaSemComprovante,
  hoje: Date,
): string {
  const dias = diasDesdeAData(entrega.data_entrega_efetiva, hoje);
  const referencia = entrega.nf_remessa ?? entrega.numero_entrega ?? entrega.id;
  if (dias === null) return `${referencia}: sem data de entrega registrada`;
  return `${referencia}: entregue ha ${dias} dias sem comprovante`;
}
