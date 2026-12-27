/**
 * Contrato v1 do `new-device-alert`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceitava no `validarAlerta` que
 * vivia em `index.ts` (etapa 065). Nada aqui aperta o conjunto recusado: so o
 * FORMATO da recusa muda, de um 422 proprio para o envelope unico de
 * `_shared/contracts`.
 *
 * `user_id` e `user_email` NAO entram: saem das claims do JWT (`index.ts`),
 * nunca do corpo — mandar os dois continua permitido e continua ignorado.
 *
 * O que foi MEDIDO no `validarAlerta` antigo e esta reproduzido letra por letra:
 *   - `browser`, `os` e `device_type`: o minimo era medido no texto APARADO
 *     (`valor.trim().length === 0`) e o TETO no texto CRU (`valor.length >
 *     TEXTO_MAX`). Nao e o padrao `requireString` (que apara antes de medir os
 *     dois): aqui `"x".repeat(254) + "  "` era recusado, e um
 *     `z.string().trim().max(254)` passaria a aceita-lo. Por isso o minimo e o
 *     teto sao medidos separadamente, no texto certo de cada um, e o `.trim()`
 *     fica no `transform` do fim — que e o valor que o handler ja consumia.
 *   - `ip_address`: ausente ou `null` sempre passaram (o navegador nao sabe o
 *     proprio IP publico, etapa 146, e o handler completa com o IP do pedido),
 *     por isso `.nullish()` e nao `.optional()`. Quando vem texto, o formato e
 *     o mesmo `isIpValido` de antes, sem aparar antes de medir: o regex era
 *     ancorado, entao `" 203.0.113.9"` era recusado e continua recusado.
 *   - `location`: opcional, sem minimo — texto vazio era ACEITO e virava
 *     `undefined` na saida. Teto medido no texto cru, como antes.
 *   - `login_time`: texto com data que o `Date.parse` entenda e no maximo 40
 *     caracteres, medidos no texto cru. Sem `.trim()`: o `Date.parse` ignora
 *     espaco em volta, entao `" 2026-12-19T12:00:00Z"` era aceito e seguia CRU
 *     para o `new Date(login_time)` do e-mail.
 *   - `.passthrough()` na raiz e em `device_info`: o handler le so os campos
 *     acima e ignorava o resto, logo chave extra nao pode derrubar a
 *     requisicao.
 *
 * `superRefine` com `return`, e nao `.refine` encadeado: o Zod roda todo
 * refinement mesmo com o valor ja sujo, e dois objetos em `fields[]` com o
 * mesmo `path` confundem quem monta a mensagem por campo.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Unica fonte do teto de texto do aparelho. A copia que vivia em `index.ts`
 * saiu junto com o `validarAlerta`, que ficou inalcancavel depois que o schema
 * passou a recusar o mesmo conjunto.
 */
export const TEXTO_MAX = 254;

/** Teto do `login_time`, medido no texto cru como o `validarAlerta` media. */
export const LOGIN_TIME_MAX = 40;

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const IPV6 = /^[0-9a-f:]+$/i;

/** Mesmo `isIpValido` que vivia em `index.ts`, sem nenhuma mudanca de regra. */
export function ipValido(valor: string): boolean {
  if (IPV4.test(valor)) return valor.split(".").every((p) => Number(p) <= 255);
  return valor.includes(":") && IPV6.test(valor);
}

/**
 * Texto obrigatorio do aparelho: minimo no texto aparado, teto no texto cru,
 * saida aparada. A mensagem e a mesma do antigo `invalid_length`.
 */
function textoDoAparelho(campo: string) {
  const mensagem = `${campo} precisa ter de 1 a ${TEXTO_MAX} caracteres`;
  return z
    .string({ required_error: mensagem, invalid_type_error: mensagem })
    .superRefine((valor, ctx) => {
      if (valor.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.too_small,
          minimum: 1,
          type: "string",
          inclusive: true,
          message: mensagem,
        });
        return;
      }
      if (valor.length > TEXTO_MAX) {
        ctx.addIssue({
          code: z.ZodIssueCode.too_big,
          maximum: TEXTO_MAX,
          type: "string",
          inclusive: true,
          message: mensagem,
        });
      }
    })
    .transform((valor) => valor.trim());
}

const deviceInfo = z
  .object(
    {
      browser: textoDoAparelho("browser"),
      os: textoDoAparelho("os"),
      device_type: textoDoAparelho("device_type"),
      ip_address: z
        .string({
          invalid_type_error: "ip_address precisa ser IPv4 ou IPv6 valido",
        })
        .refine(ipValido, {
          message: "ip_address precisa ser IPv4 ou IPv6 valido",
        })
        .nullish()
        // `null` vira `undefined` para o handler cair no IP do pedido, que era
        // o que o `validarAlerta` ja devolvia.
        .transform((valor) =>
          typeof valor === "string" ? valor.trim() : undefined,
        ),
      location: z
        .string({ invalid_type_error: `location ate ${TEXTO_MAX} caracteres` })
        .max(TEXTO_MAX, `location ate ${TEXTO_MAX} caracteres`)
        .nullish()
        // Texto so com espaco era aceito e saia como `undefined` (o e-mail
        // omite a linha), nao como recusa.
        .transform((valor) =>
          typeof valor === "string" && valor.trim() ? valor.trim() : undefined,
        ),
    },
    {
      required_error: "device_info precisa ser objeto",
      invalid_type_error: "device_info precisa ser objeto",
    },
  )
  .passthrough();

export const v1 = z
  .object({
    device_info: deviceInfo,
    login_time: z
      .string({
        required_error: "login_time precisa ser data ISO valida",
        invalid_type_error: "login_time precisa ser data ISO valida",
      })
      .superRefine((valor, ctx) => {
        if (valor.length > LOGIN_TIME_MAX) {
          ctx.addIssue({
            code: z.ZodIssueCode.too_big,
            maximum: LOGIN_TIME_MAX,
            type: "string",
            inclusive: true,
            message: "login_time precisa ser data ISO valida",
          });
          return;
        }
        if (Number.isNaN(Date.parse(valor))) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "login_time precisa ser data ISO valida",
          });
        }
      }),
  })
  .passthrough();

/** Corpo ja validado e normalizado, como o handler consome. */
export type Saida = z.output<typeof v1>;

export type Input = z.input<typeof v1>;
