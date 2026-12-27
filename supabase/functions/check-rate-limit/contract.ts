/**
 * Contrato v1 do `check-rate-limit`.
 *
 * Congela EXATAMENTE o conjunto que o antigo `validarPedido` (`index.ts`) ja
 * aceitava — medido linha a linha no handler antes de ligar o schema. Nada aqui
 * aperta o contrato; so o FORMATO da recusa muda (passa a sair no envelope
 * unico 422 de `_shared/contracts`).
 *
 * O que foi medido e preservado:
 *   - `ip_address` NAO era aparado. `validarIp` comparava `valor.length` e
 *     rodava a regex sobre o texto CRU, entao " 203.0.113.9" ja era recusado e
 *     o teto de 45 media o texto cru. Por isso nao ha `.trim()` aqui: um
 *     `.trim()` passaria a ACEITAR o que era recusado.
 *   - `endpoint` ERA aparado antes de medir (`corpo.endpoint.trim()`), e o
 *     valor aparado e o que vai para a chave do ledger. `z.string().trim()`
 *     transforma antes de medir, logo "  predict-delays " continua valido e o
 *     teto de 120 continua medindo o texto aparado. Como o aparo tambem zera
 *     "   ", nao ha regra separada para so-espaco: um erro por campo.
 *   - `user_id` aceitava `undefined` E `null` (o handler testava os dois antes
 *     de olhar o formato) e gravava `null` nos dois casos: por isso
 *     `.nullish()`, nao `.optional()`. Tambem nao era aparado — " <uuid> "
 *     reprovava na regex antes e continua reprovando.
 *   - `.passthrough()`: o handler le so estes tres campos e ignora o resto do
 *     corpo. Recusar chave extra agora derrubaria quem ja manda campo a mais
 *     (o smoke test desta funcao, `index_test.ts`, manda `__fuzz__`).
 *
 * Cada campo usa um `superRefine` com `return` apos o primeiro problema: o Zod
 * roda todo refinement encadeado mesmo com o valor ja sujo, e dois objetos em
 * `fields[]` com o mesmo `path` confundem quem monta a mensagem por campo.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/** Teto do `ip_address` cru: 45 = IPv6 com zona. Era o limite de `validarIp`. */
export const MAX_IP = 45;
/** Teto do `endpoint` JA APARADO. Unica fonte: `index.ts` nao repete o numero. */
export const MAX_ENDPOINT = 120;

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const IPV6 = /^[0-9a-f:]+$/i;
/**
 * `endpoint` vira chave do ledger e e ecoado no log: slug minusculo, nunca
 * texto livre — sem isso um `endpoint` com quebra de linha injeta linha falsa.
 * O proprio padrao ja exige de 2 a 120 caracteres; a checagem de tamanho vem
 * antes so para a mensagem dizer qual foi o problema.
 */
const ENDPOINT_PATTERN = /^[a-z0-9][a-z0-9_\-/]{1,119}$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const v1 = z
  .object({
    ip_address: z.string().superRefine((v, ctx) => {
      if (v.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.too_small,
          minimum: 1,
          type: "string",
          inclusive: true,
          message: "ip_address nao pode ser vazio",
        });
        return;
      }
      if (v.length > MAX_IP) {
        ctx.addIssue({
          code: z.ZodIssueCode.too_big,
          maximum: MAX_IP,
          type: "string",
          inclusive: true,
          message: `ip_address ate ${MAX_IP} caracteres`,
        });
        return;
      }
      // Mesmo criterio de `validarIp`: IPv4 com octeto <= 255, ou IPv6 (precisa
      // ter ":" e so digitos hexadecimais e ":").
      const valido = IPV4.test(v)
        ? v.split(".").every((p) => Number(p) <= 255)
        : v.includes(":") && IPV6.test(v);
      if (!valido) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "ip_address precisa ser IPv4 ou IPv6 valido",
        });
      }
    }),

    endpoint: z
      .string()
      .trim()
      .superRefine((v, ctx) => {
        if (v.length < 2) {
          ctx.addIssue({
            code: z.ZodIssueCode.too_small,
            minimum: 2,
            type: "string",
            inclusive: true,
            message: "endpoint precisa ter ao menos 2 caracteres",
          });
          return;
        }
        if (v.length > MAX_ENDPOINT) {
          ctx.addIssue({
            code: z.ZodIssueCode.too_big,
            maximum: MAX_ENDPOINT,
            type: "string",
            inclusive: true,
            message: `endpoint ate ${MAX_ENDPOINT} caracteres`,
          });
          return;
        }
        if (!ENDPOINT_PATTERN.test(v)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              "endpoint aceita so minusculas, numeros, _ - / e comeca por letra ou numero",
          });
        }
      }),

    user_id: z
      .string()
      .superRefine((v, ctx) => {
        if (!UUID_PATTERN.test(v)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "user_id precisa ser uuid",
          });
        }
      })
      .nullish(),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
