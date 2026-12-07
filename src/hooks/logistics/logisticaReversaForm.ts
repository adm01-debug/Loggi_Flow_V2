import type { LogisticaReversa } from "./useLogisticaReversaReal";

/** numeric(10,2) na coluna valor_estorno: até 99.999.999,99. */
export const VALOR_ESTORNO_MAXIMO = 99999999.99;

/** Sentinela do Select (Radix não aceita value vazio) para "sem vínculo". */
export const SEM_VINCULO = "__sem_vinculo__";

export type PrioridadeReversa = "alta" | "media" | "baixa";

export interface FormReversa {
  motivo: string;
  descricao_detalhada: string;
  prioridade: PrioridadeReversa;
  codigo_rastreio_reverso: string;
  cliente_id: string;
  entrega_id: string;
  valor_estorno: string;
}

export const FORM_REVERSA_VAZIO: FormReversa = {
  motivo: "",
  descricao_detalhada: "",
  prioridade: "media",
  codigo_rastreio_reverso: "",
  cliente_id: SEM_VINCULO,
  entrega_id: SEM_VINCULO,
  valor_estorno: "",
};

export function formDeReversa(item: LogisticaReversa): FormReversa {
  const prioridade = ["alta", "media", "baixa"].includes(item.prioridade)
    ? (item.prioridade as PrioridadeReversa)
    : "media";
  return {
    motivo: item.motivo,
    descricao_detalhada: item.descricao_detalhada ?? "",
    prioridade,
    codigo_rastreio_reverso: item.codigo_rastreio_reverso ?? "",
    cliente_id: item.cliente_id ?? SEM_VINCULO,
    entrega_id: item.entrega_id ?? SEM_VINCULO,
    valor_estorno:
      item.valor_estorno === null || item.valor_estorno === undefined
        ? ""
        : String(item.valor_estorno),
  };
}

export type ResultadoValor =
  { ok: true; valor: number | null } | { ok: false; erro: string };

/** Aceita "1234.56" ou "1.234,56"; vazio = sem estorno (null). */
export function parseValorEstorno(texto: string): ResultadoValor {
  const bruto = texto.trim();
  if (bruto === "") return { ok: true, valor: null };
  const normalizado = bruto.includes(",")
    ? bruto.replace(/\./g, "").replace(",", ".")
    : bruto;
  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) {
    return {
      ok: false,
      erro: "Valor de estorno inválido. Use um número positivo com até 2 casas decimais.",
    };
  }
  const valor = Number(normalizado);
  if (valor > VALOR_ESTORNO_MAXIMO) {
    return { ok: false, erro: "Valor de estorno acima do limite permitido." };
  }
  return { ok: true, valor };
}

export interface PayloadReversa {
  motivo: string;
  descricao_detalhada: string | null;
  prioridade: PrioridadeReversa;
  codigo_rastreio_reverso: string | null;
  cliente_id: string | null;
  entrega_id: string | null;
  valor_estorno: number | null;
}

export type ResultadoPayload =
  { ok: true; payload: PayloadReversa } | { ok: false; erro: string };

export function montarPayload(form: FormReversa): ResultadoPayload {
  const motivo = form.motivo.trim();
  if (!motivo) return { ok: false, erro: "Informe o motivo da solicitação." };
  const estorno = parseValorEstorno(form.valor_estorno);
  if (!estorno.ok) return estorno;
  return {
    ok: true,
    payload: {
      motivo,
      descricao_detalhada: form.descricao_detalhada.trim() || null,
      prioridade: form.prioridade,
      codigo_rastreio_reverso: form.codigo_rastreio_reverso.trim() || null,
      cliente_id: form.cliente_id === SEM_VINCULO ? null : form.cliente_id,
      entrega_id: form.entrega_id === SEM_VINCULO ? null : form.entrega_id,
      valor_estorno: estorno.valor,
    },
  };
}
