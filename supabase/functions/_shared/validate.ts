/**
 * Lightweight validation helpers for edge functions (no Zod dependency in Deno).
 */
import { erroDeContrato } from "./contracts/errors.ts";
import { VERSAO_PADRAO } from "./contracts/version.ts";
import { requestIdAtual } from "./requestId.ts";

export class ValidationError extends Error {
  // Campo declarado e atribuido no corpo, nao `constructor(public field)`: o
  // gerador de `docs/api/openapi.yaml` importa os `contract.ts` pelo Node
  // (`scripts/contracts/gen-openapi.mjs:53`), que roda TypeScript em modo
  // strip-only e recusa parameter property com
  // ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX. Sem isto, qualquer contrato que alcance
  // este arquivo no grafo derruba `npm run openapi:check` — medido com
  // `scheduled-reports/contract.ts`, que importa `./fields.ts`.
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.field = field;
    this.name = "ValidationError";
  }
}

export function requireString(
  obj: Record<string, unknown>,
  field: string,
  opts?: { minLength?: number; maxLength?: number; pattern?: RegExp },
): string {
  const val = obj[field];
  if (typeof val !== "string" || val.trim().length === 0) {
    throw new ValidationError(
      field,
      `${field} is required and must be a non-empty string`,
    );
  }
  const trimmed = val.trim();
  if (opts?.minLength && trimmed.length < opts.minLength) {
    throw new ValidationError(
      field,
      `${field} must be at least ${opts.minLength} characters`,
    );
  }
  if (opts?.maxLength && trimmed.length > opts.maxLength) {
    throw new ValidationError(
      field,
      `${field} must be at most ${opts.maxLength} characters`,
    );
  }
  if (opts?.pattern && !opts.pattern.test(trimmed)) {
    throw new ValidationError(field, `${field} has invalid format`);
  }
  return trimmed;
}

export function requireNumber(
  obj: Record<string, unknown>,
  field: string,
  opts?: { min?: number; max?: number },
): number {
  // `Number(x)` sozinho aceita lixo: Number(null) e Number("") sao 0,
  // Number(true) e 1, Number([]) e 0. Com `{ min: 0 }` um payload com
  // `"peso_kg": null` passava como 0 kg, e `"volumes": []` como 0 volume.
  // BigInt e Symbol fazem `Number(x)` LANCAR TypeError, que vazaria como 500 em
  // vez de 400. Por isso o tipo e conferido antes da conversao.
  const raw = obj[field];
  const parsed =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && raw.trim() !== ""
        ? Number(raw)
        : Number.NaN;
  const val = parsed;
  if (!Number.isFinite(val)) {
    throw new ValidationError(
      field,
      `${field} is required and must be a number`,
    );
  }
  if (opts?.min !== undefined && val < opts.min) {
    throw new ValidationError(field, `${field} must be >= ${opts.min}`);
  }
  if (opts?.max !== undefined && val > opts.max) {
    throw new ValidationError(field, `${field} must be <= ${opts.max}`);
  }
  return val;
}

export function optionalString(
  obj: Record<string, unknown>,
  field: string,
): string | undefined {
  const val = obj[field];
  if (val === undefined || val === null || val === "") return undefined;
  if (typeof val !== "string")
    throw new ValidationError(field, `${field} must be a string`);
  return val.trim();
}

export function requireEnum<T extends string>(
  obj: Record<string, unknown>,
  field: string,
  values: readonly T[],
): T {
  const val = requireString(obj, field);
  if (!values.includes(val as T)) {
    throw new ValidationError(
      field,
      `${field} must be one of: ${values.join(", ")}`,
    );
  }
  return val as T;
}

export function validationErrorResponse(
  err: ValidationError,
  corsHeaders: Record<string, string>,
): Response {
  // Envelope unico de erro dos contratos: `{code, message, fields, version,
  // requestId}`. Antes saia `{error, field, message}`, um segundo formato de 422
  // que o front precisava tratar em separado. O `field` do `ValidationError` vira
  // `fields[0].path`; o `code` do campo e `invalid_value`, o
  // generico que o repo ja usa em `fields[].code` (vocabulario minusculo, estilo
  // issue do Zod: invalid_type, invalid_length, custom): `ValidationError` so
  // carrega `field` e `message`, sem o tipo da falha, e nao ha o que afirmar de
  // mais fino sem inventar.
  // A assinatura nao recebe `Request` (as ~8 chamadas passam so os headers), entao
  // o requestId vem do contexto ambiente de `requestId.ts`; quando o runtime nao
  // sustenta esse contexto, sai `null`, como o tipo do envelope ja preve.
  const corpo = erroDeContrato(
    "VALIDATION_FAILED",
    err.message,
    { version: VERSAO_PADRAO, requestId: requestIdAtual() ?? null },
    [{ path: err.field, code: "invalid_value", message: err.message }],
  );
  return new Response(JSON.stringify(corpo), {
    status: 422,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "X-Contract-Version": VERSAO_PADRAO,
    },
  });
}
