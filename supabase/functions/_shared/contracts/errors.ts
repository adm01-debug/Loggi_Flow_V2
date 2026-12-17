/**
 * Tipo unico de erro dos contratos (etapa 020). Toda edge function que falha
 * responde este envelope, com `version` e `requestId` para o log fechar com o
 * que o cliente viu.
 */
import type { ErrorCode } from "./errorCodes.ts";

export interface ContractFieldError {
  path: string;
  code: string;
  message: string;
}

export interface ContractError {
  code: ErrorCode;
  message: string;
  fields: ContractFieldError[];
  version: string;
  requestId: string | null;
}

/** Erro de negocio que o handler lanca e o `withContract` traduz em HTTP. */
export class ContractFailure extends Error {
  readonly code: ErrorCode;
  readonly fields: ContractFieldError[];

  constructor(
    code: ErrorCode,
    message: string,
    fields: ContractFieldError[] = [],
  ) {
    super(message);
    this.name = "ContractFailure";
    this.code = code;
    this.fields = fields;
  }
}

/** Envelope de erro pronto para ir ao cliente. */
export function erroDeContrato(
  code: ErrorCode,
  message: string,
  ctx: { version: string; requestId: string | null },
  fields: ContractFieldError[] = [],
): ContractError {
  return {
    code,
    message,
    fields,
    version: ctx.version,
    requestId: ctx.requestId,
  };
}
