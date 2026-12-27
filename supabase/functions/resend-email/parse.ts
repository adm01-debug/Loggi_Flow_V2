import { requireString, ValidationError } from "../_shared/validate.ts";
import {
  EMAIL,
  FROM,
  MAX_EMAIL_LENGTH,
  MAX_HTML_LENGTH,
  MAX_RECIPIENTS,
  MAX_SUBJECT_LENGTH,
} from "./limites.ts";

// Os limites e os dois regex moram em `./limites.ts`, que nao importa nada:
// `contract.ts` precisa deles sem arrastar `_shared/validate.ts` para o grafo do
// Node (ver o cabecalho de `limites.ts`). Reexportados aqui porque
// `tests/contracts/resend-email-contrato.spec.ts:5-9` ja os importava desta
// porta — uma constante so, agora num arquivo que os dois grafos carregam.
export {
  EMAIL,
  FROM,
  MAX_EMAIL_LENGTH,
  MAX_HTML_LENGTH,
  MAX_RECIPIENTS,
  MAX_SUBJECT_LENGTH,
} from "./limites.ts";

export interface EmailRequest {
  to: string[];
  subject: string;
  html: string;
  from?: string;
}

function requireRecipient(value: unknown, index: number | null): string {
  const rotulo = index === null ? "to" : `to[${index}]`;

  if (typeof value !== "string") {
    throw new ValidationError("to", `${rotulo} must be a string email address`);
  }
  const email = value.trim();
  if (
    email.length === 0 ||
    email.length > MAX_EMAIL_LENGTH ||
    !EMAIL.test(email)
  ) {
    throw new ValidationError("to", `${rotulo} must be a valid email address`);
  }
  return email;
}

/**
 * B-04: `to`, `subject` e `html` iam crus para o provedor — endereço malformado
 * virava erro pago do Resend devolvido ao cliente e corpo sem teto virava
 * cobrança (e risco de bloqueio da conta). Validação aqui, antes da chamada.
 */
export function parseEmailRequest(body: Record<string, unknown>): EmailRequest {
  const bruto = body.to;
  let to: string[];
  if (Array.isArray(bruto)) {
    if (bruto.length === 0) {
      throw new ValidationError("to", "to must have at least one recipient");
    }
    if (bruto.length > MAX_RECIPIENTS) {
      throw new ValidationError(
        "to",
        `to must have at most ${MAX_RECIPIENTS} recipients`,
      );
    }
    to = bruto.map((item, i) => requireRecipient(item, i));
  } else {
    to = [requireRecipient(bruto, null)];
  }

  const subject = requireString(body, "subject", {
    maxLength: MAX_SUBJECT_LENGTH,
  });

  const html = requireString(body, "html", { maxLength: MAX_HTML_LENGTH });

  const from =
    body.from === undefined || body.from === null || body.from === ""
      ? undefined
      : requireString(body, "from", {
          maxLength: MAX_EMAIL_LENGTH,
          pattern: FROM,
        });

  return { to, subject, html, from };
}
