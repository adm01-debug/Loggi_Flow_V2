/**
 * Data de entrega: so a que a transportadora informou.
 *
 * O relogio do servidor diz quando NOS soubemos, nao quando a mercadoria chegou.
 * Gravar "agora" encurtava ou esticava o prazo medido e, pior, virava a data de
 * `pedido.entregue`, que e de onde o Financeiro conta o vencimento (RN-10).
 * Sem data real o campo fica vazio e o motivo vai para as observacoes.
 */
import { dataIsoDeEvento } from "./rodonaves-tracking.ts";

export const MOTIVO_SEM_DATA_REAL =
  "Data de entrega não informada pela transportadora";

/** Texto ISO, `dd/mm/aaaa hh:mm` ou epoch (segundos ou milissegundos). */
export function dataRealDaEntrega(bruta: unknown): string | null {
  if (typeof bruta === "string") return dataIsoDeEvento(bruta);
  if (typeof bruta !== "number" || !Number.isFinite(bruta) || bruta <= 0) {
    return null;
  }
  const data = new Date(bruta < 1e11 ? bruta * 1000 : bruta);
  return Number.isNaN(data.getTime()) ? null : data.toISOString();
}

/** Marcada por `camposDaEntregaConfirmada`: nenhuma rotina deve preencher a data. */
export function semDataReal(observacoes: string | null | undefined): boolean {
  return (observacoes ?? "").includes(MOTIVO_SEM_DATA_REAL);
}

/** Campos a gravar junto com `status = 'entregue'`. */
export function camposDaEntregaConfirmada(
  bruta: unknown,
  observacoes: string | null | undefined,
): { data_entrega_efetiva: string } | { observacoes?: string } {
  const data = dataRealDaEntrega(bruta);
  if (data) return { data_entrega_efetiva: data };
  if (semDataReal(observacoes)) return {};
  return {
    observacoes: [observacoes?.trim(), `${MOTIVO_SEM_DATA_REAL}.`]
      .filter(Boolean)
      .join("\n"),
  };
}
