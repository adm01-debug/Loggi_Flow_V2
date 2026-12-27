/**
 * Contrato v1 do `execute-protocol`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceitava em `validarProtocolo`
 * (`index.ts`, etapa 072): so `vehicle_id` e `protocol_name` sao lidos, e nada
 * aqui aperta o conjunto do que era recusado — muda so o formato da recusa, que
 * passa a ser o envelope unico (422 `VALIDATION_FAILED` com `fields[].path`).
 *
 * Medido no handler antigo, caso a caso:
 *   - `vehicle_id` era comparado com o regex de uuid SEM aparar o texto
 *     (`typeof === "string"` e `UUID_PATTERN.test(valor)`), entao " uuid " era
 *     RECUSADO. Por isso nao ha `.trim()` aqui: apara-lo passaria a aceitar o
 *     que o handler recusava hoje.
 *   - `protocol_name` era aparado ANTES de medir (`corpo.protocol_name.trim()`),
 *     logo " REBOOT_OBD_GATEWAY " era aceito e normalizado. O `.trim()` do Zod
 *     transforma antes das checagens, medindo o mesmo texto de antes — e ja
 *     recusa "   " sozinho, sem refinamento extra.
 *   - o teto de 64 nao e invencao: `MAX_PROTOCOL_NAME` ja existia no handler, e
 *     o proprio `PROTOCOL_PATTERN` ({2,63} depois da inicial) limita em 64.
 *
 * `superRefine` com `return`, e nao `.refine` encadeado nem `.max()` junto do
 * regex: o Zod roda toda checagem seguinte mesmo com o valor ja sujo, e um nome
 * de 100 caracteres sairia com DOIS objetos em `fields`, ambos com path
 * `protocol_name` (teto e formato). Quem monta a mensagem do formulario por
 * campo recebia duas.
 *
 * `.passthrough()`: o handler le so os dois campos e ignora o resto do corpo —
 * chave extra nao pode derrubar a requisicao de quem ja manda campo a mais.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Unica fonte dos limites. As copias que viviam em `index.ts` sairam junto com
 * o `validarProtocolo`, que ficou inalcancavel depois que o schema passou a
 * recusar exatamente o mesmo conjunto.
 */
export const MAX_PROTOCOL_NAME = 64;

/** Mesmo regex do handler antigo: uuid em minuscula ou maiuscula, sem aparar. */
export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * O nome do protocolo vira argumento da RPC e chave de log: maiusculo com
 * underscore e o formato usado (`REBOOT_OBD_GATEWAY`).
 */
export const PROTOCOL_PATTERN = /^[A-Z][A-Z0-9_]{2,63}$/;

export const v1 = z
  .object({
    vehicle_id: z.string().regex(UUID_PATTERN, "vehicle_id precisa ser uuid"),
    protocol_name: z
      .string()
      .trim()
      .superRefine((v, ctx) => {
        if (v.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.too_small,
            minimum: 1,
            type: "string",
            inclusive: true,
            message: "protocol_name nao pode ser vazio",
          });
          return;
        }
        if (v.length > MAX_PROTOCOL_NAME) {
          ctx.addIssue({
            code: z.ZodIssueCode.too_big,
            maximum: MAX_PROTOCOL_NAME,
            type: "string",
            inclusive: true,
            message: `protocol_name ate ${MAX_PROTOCOL_NAME} caracteres`,
          });
          return;
        }
        if (!PROTOCOL_PATTERN.test(v)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "protocol_name maiusculo com underscore",
          });
        }
      }),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
