/**
 * Parser de corpo com limite (etapa 022).
 *
 * Le o corpo cru (a assinatura HMAC precisa do texto exato), recusa acima de
 * `maxBytes` com `PAYLOAD_TOO_LARGE` **antes** de gastar memoria decodificando,
 * e valida o JSON contra o schema Zod da versao pedida. Erro de campo vira
 * `VALIDATION_FAILED` com a lista de `fields` — um formato so, para o cliente
 * tratar.
 */
import type { ZodType } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { ContractFailure } from "./errors.ts";

export interface OpcoesDeParse {
  maxBytes?: number;
}

const LIMITE_PADRAO = 256_000;

export class CorpoCru {
  constructor(readonly texto: string) {}
}

/** Le o corpo cru respeitando o teto de tamanho. Nao valida nada. */
export async function lerCorpoCru(
  req: Request,
  { maxBytes = LIMITE_PADRAO }: OpcoesDeParse = {},
): Promise<string> {
  const declarado = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(declarado) && declarado > maxBytes) {
    throw new ContractFailure(
      "PAYLOAD_TOO_LARGE",
      `Corpo maior que o limite de ${maxBytes} bytes.`,
    );
  }
  const texto = await req.text();
  if (new TextEncoder().encode(texto).length > maxBytes) {
    throw new ContractFailure(
      "PAYLOAD_TOO_LARGE",
      `Corpo maior que o limite de ${maxBytes} bytes.`,
    );
  }
  return texto;
}

/** JSON do texto com erro 400 em vez de excecao. */
export function comoJson(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    throw new ContractFailure("INVALID_JSON", "Corpo nao e JSON valido.");
  }
}

/**
 * Valida o valor contra o schema e devolve o dado tipado. A falha lista cada
 * `path` com o primeiro codigo/mensagem do Zod, que e o que o cliente usa para
 * apontar o campo no formulario.
 */
export function validarCom<T>(schema: ZodType<T>, valor: unknown): T {
  const resultado = schema.safeParse(valor);
  if (resultado.success) return resultado.data;
  const campos = resultado.error.issues.map((issue) => ({
    path: issue.path.join(".") || "(raiz)",
    code: issue.code,
    message: issue.message,
  }));
  throw new ContractFailure(
    "VALIDATION_FAILED",
    mensagemDaFalha(campos),
    campos,
  );
}

/**
 * Texto do `message` do envelope. Era fixo em "Payload invalido." e as telas
 * mostram justamente esse campo no toast (`erroDeCorpo` em
 * `src/lib/edgeClient.ts` copia `message`), entao quem errava um campo lia so
 * "Payload invalido." em vez do nome e do limite do campo — medido em
 * `scheduled-reports`. O detalhe segue tambem em `fields[]`, intacto.
 */
function mensagemDaFalha(campos: { path: string; message: string }[]): string {
  const primeiro = campos[0];
  if (!primeiro) return "Payload invalido.";
  // So prefixa com o caminho quando a mensagem ainda nao nomeia o campo: os
  // schemas deste repo copiam os textos de `_shared/validate.ts` ("name is
  // required and must be a non-empty string"), e repetir o nome deixaria o
  // toast com "reportData.name: name is required...". Mensagem padrao do Zod
  // ("Required") nao diz o campo, e ai o caminho e a unica pista.
  const campo = primeiro.path.split(".").pop() ?? "";
  // Sem "(+N)" no fim: um unico campo errado rende mais de um issue quando o
  // schema o checa duas vezes (tamanho e formato), e o contador faria a tela
  // dizer que ha outro campo para corrigir quando nao ha. `fields[]` lista
  // todos para quem quiser destacar os campos no formulario.
  return campo === "" ||
    primeiro.path === "(raiz)" ||
    primeiro.message.includes(campo)
    ? primeiro.message
    : `${primeiro.path}: ${primeiro.message}`;
}

/** Atalho: corpo cru + JSON + validacao. */
export async function parseJsonBody<T>(
  req: Request,
  schema: ZodType<T>,
  opcoes: OpcoesDeParse = {},
): Promise<{ data: T; raw: string }> {
  const raw = await lerCorpoCru(req, opcoes);
  return { data: validarCom(schema, comoJson(raw)), raw };
}
