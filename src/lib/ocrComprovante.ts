import { rotuloOcr } from "@/hooks/security/useReceiptAudit";

/**
 * Aviso de OCR mostrado a quem sobe o comprovante de entrega.
 *
 * O operador não lê `delivery_receipt_audit` (policy de SELECT é só admin), então o
 * estado vem da resposta da edge `ocr-receipt-processor`, que grava na tabela o mesmo
 * `ocr_status` (pending | processed | failed | not_implemented). O rótulo curto é o de
 * `rotuloOcr` (mesmo texto da tela de auditoria); aqui só se acrescenta o detalhe.
 */
export type StatusOcr = "pending" | "processed" | "failed" | "not_implemented";
export type EstadoOcr = StatusOcr | "desativado";

export interface AvisoOcr {
  estado: EstadoOcr;
  titulo: string;
  detalhe: string;
  /** `alerta` só para falha real; o OCR não executado é esperado e não é alarmante. */
  tom: "neutro" | "sucesso" | "alerta";
}

const DETALHES: Record<EstadoOcr, Pick<AvisoOcr, "detalhe" | "tom">> = {
  not_implemented: {
    detalhe:
      "a leitura automática ainda não está ativa. O comprovante foi salvo e fica para conferência manual.",
    tom: "neutro",
  },
  failed: {
    detalhe:
      "o comprovante foi salvo, mas a leitura automática falhou. Confira os dados manualmente.",
    tom: "alerta",
  },
  processed: {
    detalhe: "os dados do comprovante foram lidos.",
    tom: "sucesso",
  },
  pending: {
    detalhe: "a leitura automática ainda não terminou.",
    tom: "neutro",
  },
  desativado: {
    detalhe:
      "a leitura automática está desligada nas configurações. O comprovante foi salvo.",
    tom: "neutro",
  },
};

export function montarAvisoOcr(estado: EstadoOcr): AvisoOcr {
  const titulo = estado === "desativado" ? "OCR desativado" : rotuloOcr(estado);
  return { estado, titulo, ...DETALHES[estado] };
}

interface RespostaOcr {
  success?: boolean;
  data?: { implemented?: boolean };
}

/** Traduz o retorno de `supabase.functions.invoke("ocr-receipt-processor")`. */
export function estadoOcrDaResposta(erro: unknown, dados: unknown): StatusOcr {
  if (erro) return "failed";
  const resposta = dados as RespostaOcr | null | undefined;
  if (resposta?.success !== true) return "pending";
  return resposta.data?.implemented === false ? "not_implemented" : "processed";
}
