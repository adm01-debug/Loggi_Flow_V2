/**
 * Contrato v1 do `resend-email`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceita hoje: quem recusava ate
 * aqui era `parseEmailRequest` (`parse.ts:38-68`), que responde
 * `validationErrorResponse` — 422 tambem (`_shared/validate.ts:118`), mas no
 * envelope antigo `{error, field, message}`, um campo so. O schema reproduz
 * aquelas regras campo a campo e a recusa passa a sair no envelope unico de
 * `_shared/contracts` (422 `VALIDATION_FAILED` com `fields[].path`).
 *
 * `parse.ts` segue no caminho depois da validacao, como em `webhook-status`:
 * e ele quem monta o objeto tipado (`EmailRequest`) que a chamada ao provedor
 * consome, ja aparado.
 *
 * Os limites e os dois regex vem de `./limites.ts`, um arquivo sem import
 * nenhum, e nao de `./parse.ts`: medido em 2026-12-26, importar `parse.ts` aqui
 * arrastava `_shared/validate.ts` para o grafo do NODE
 * (`scripts/contracts/gen-openapi.mjs:42-53` carrega todo `<fn>/contract.ts`) e
 * matava o processo com `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX` em
 * `_shared/validate.ts:7` — `openapi:check` e `openapi:gen` saiam com exit 1
 * para TODAS as funcoes. O caminho inverso (constantes aqui) tambem nao serve:
 * `tests/contracts/resend-email-contrato.spec.ts` importa `parse.ts` pelo
 * Vitest, que nao resolve a URL `deno.land/x/zod`. Com o terceiro arquivo os
 * dois grafos carregam a MESMA constante sem puxar o do outro, e `parse.ts`
 * reexporta os nomes para quem ja os importava de la.
 *
 * `.passthrough()`: `parseEmailRequest` (`parse.ts:46-80`) le so `body.to`,
 * `body.subject`, `body.html` e `body.from` e nao olha mais nada, entao chave
 * extra nunca derrubou a requisicao e nao pode passar a derrubar.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import {
  EMAIL,
  FROM,
  MAX_EMAIL_LENGTH,
  MAX_HTML_LENGTH,
  MAX_RECIPIENTS,
  MAX_SUBJECT_LENGTH,
} from "./limites.ts";

/**
 * `to` aceita string OU lista (`parse.ts:39-53`), e a recusa SEMPRE citava o
 * campo "to", mesmo quando o endereco ruim estava no item 3 da lista
 * (`requireRecipient` lanca `new ValidationError("to", ...)` com o rotulo
 * `to[3]` so na mensagem, `parse.ts:21-32`). Por isso `superRefine` sobre
 * `z.unknown()` e nao `z.array(...)`: `z.array` reportaria `path: ["to", 3]`, um
 * caminho que o cliente nunca viu.
 *
 * `return` apos o primeiro problema: sem ele uma lista com dois enderecos ruins
 * sairia com dois objetos em `fields[]`, ambos com `path: "to"`, e quem monta a
 * mensagem do formulario por campo receberia duas.
 *
 * Medido com zod 3.22.4 (`contract.test.ts`): `{}`, `{to: null}`, `{to: 12345}`,
 * `{to: []}`, `{to: {}}` e `{to: ["a@b.com", 7]}` saem todos com um unico
 * `path: "to"`.
 */
const destinatarios = z.unknown().superRefine((valor, ctx) => {
  if (Array.isArray(valor)) {
    if (valor.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_small,
        minimum: 1,
        type: "array",
        inclusive: true,
        message: "to must have at least one recipient",
      });
      return;
    }
    if (valor.length > MAX_RECIPIENTS) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_big,
        maximum: MAX_RECIPIENTS,
        type: "array",
        inclusive: true,
        message: `to must have at most ${MAX_RECIPIENTS} recipients`,
      });
      return;
    }
  }

  // String solta vira lista de um, exatamente como `parse.ts:52` faz ao chamar
  // `requireRecipient(bruto, null)`.
  const lista = Array.isArray(valor) ? valor : [valor];
  for (const item of lista) {
    if (typeof item !== "string") {
      ctx.addIssue({
        code: z.ZodIssueCode.invalid_type,
        expected: "string",
        received: item === null ? "null" : typeof item,
        message: "to must be a string email address",
      });
      return;
    }
    // O endereco e medido JA APARADO porque era assim que `requireRecipient`
    // media (`parse.ts:26-29`: `value.trim()` antes do comprimento e do regex).
    // Medido: `" a@b.com "` era ACEITO e um `z.string().email()` seco o
    // recusaria.
    const email = item.trim();
    if (
      email.length === 0 ||
      email.length > MAX_EMAIL_LENGTH ||
      !EMAIL.test(email)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "to must be a valid email address",
      });
      return;
    }
  }
});

/**
 * Paridade com `requireString` (`_shared/validate.ts:21-39`): recusa com
 * `val.trim().length === 0` e compara o teto com `val.trim()`. O `.trim()` do
 * Zod transforma ANTES de medir, entao `min(1)` ja recusa "   " sozinho (sem
 * `.refine`, que daria um segundo erro no mesmo campo) e `max(...)` mede o mesmo
 * texto de antes — um assunto de 200 com espaco sobrando no fim era aceito e
 * `z.string().max(200)` sem `.trim()` o recusaria.
 *
 * `min(1)` e `max(...)` nunca falham juntos no mesmo valor, entao segue um erro
 * por campo mesmo sem `superRefine`.
 */
const textoComTeto = (teto: number) => z.string().trim().min(1).max(teto);

/**
 * `from` e acessorio e `undefined`, `null` E `""` significam ausente
 * (`parse.ts:63-65` testa os tres antes de chamar `requireString`): o padrao
 * "Loggi Flow <notificacoes@promobrindes.com.br>" entra no lugar. Por isso os
 * tres saem daqui SEM erro, em vez de um `.optional()` seco — quem serializa
 * ausencia como `null` ou como texto vazio tinha o e-mail enviado e nao pode
 * passar a ser recusado.
 *
 * Quando vem preenchido, vale o mesmo que `requireString(..., { maxLength: 320,
 * pattern: FROM })`: texto aparado, nao vazio, dentro do teto e no formato
 * "Nome <email>" ou email puro — o regex barra `\r\n`, que e injecao de
 * cabecalho no provedor.
 *
 * `superRefine` com `return`, e nao uma uniao: medido em 2026-12-26,
 * `{from: "   "}` na uniao `[z.string().trim().min(1).max(320).regex(FROM),
 * z.literal("")]` saia com DOIS objetos em `fields`, ambos com `path: "from"` —
 * o `min(1)` e o `.regex(...)` falham juntos no texto aparado. A ordem das
 * checagens aqui e a mesma de `requireString`: vazio, depois teto, depois
 * formato.
 */
const remetente = z.unknown().superRefine((valor, ctx) => {
  if (valor === undefined || valor === null || valor === "") return;
  if (typeof valor !== "string") {
    ctx.addIssue({
      code: z.ZodIssueCode.invalid_type,
      expected: "string",
      received: typeof valor,
      message: "from must be a string",
    });
    return;
  }
  const texto = valor.trim();
  if (texto.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.too_small,
      minimum: 1,
      type: "string",
      inclusive: true,
      message: "from is required and must be a non-empty string",
    });
    return;
  }
  if (texto.length > MAX_EMAIL_LENGTH) {
    ctx.addIssue({
      code: z.ZodIssueCode.too_big,
      maximum: MAX_EMAIL_LENGTH,
      type: "string",
      inclusive: true,
      message: `from must be at most ${MAX_EMAIL_LENGTH} characters`,
    });
    return;
  }
  if (!FROM.test(texto)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "from has invalid format",
    });
  }
});

export const v1 = z
  .object({
    to: destinatarios,
    subject: textoComTeto(MAX_SUBJECT_LENGTH),
    html: textoComTeto(MAX_HTML_LENGTH),
    from: remetente,
  })
  .passthrough();

export type Input = z.infer<typeof v1>;

/**
 * Schema PUBLICADO no OpenAPI (`scripts/contracts/gen-openapi.mjs:56-57` prefere
 * `v1OpenAPI` ao `v1`), pelo mesmo motivo de `lalamove-webhook`: `to` e `from`
 * sao `z.unknown().superRefine(...)` para que o erro saia num unico
 * `fields[].path`, e `unknown` nao tem forma a publicar. Medido em 2026-12-26,
 * `z.toJSONSchema(v1, { io: "input" })` devolvia `"to": {}`, `"from": {}` e
 * `from` DENTRO de `required` — um documento publico que pede um campo que a
 * funcao trata como acessorio.
 *
 * Nao e uma segunda regra de validacao: nada o valida em tempo de execucao, so o
 * `v1` recusa. O que ele descreve e o mesmo conjunto que o `v1` aceita —
 * endereco solto ou lista de ate `MAX_RECIPIENTS`, `from` ausente/nulo/vazio ou
 * "Nome <email>" — e, como o `v1`, deixa chave extra passar.
 */
const enderecoPublicado = z.string().min(1).max(MAX_EMAIL_LENGTH);

export const v1OpenAPI = z
  .object({
    to: z.union([
      enderecoPublicado,
      z.array(enderecoPublicado).min(1).max(MAX_RECIPIENTS),
    ]),
    subject: textoComTeto(MAX_SUBJECT_LENGTH),
    html: textoComTeto(MAX_HTML_LENGTH),
    from: enderecoPublicado.nullish(),
  })
  .passthrough();
