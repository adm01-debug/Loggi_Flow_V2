/**
 * Contrato v1 do `log-security-event`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceitava: os sete campos que
 * `index.ts` le (`event_type`, `description`, `severity`, `user_id`,
 * `ip_address`, `user_agent`, `metadata`). Cada limite abaixo foi medido no
 * antigo `validarEvento`, que ficou inalcancavel depois desta ligacao e saiu do
 * `index.ts` — nada aqui aperta o contrato:
 *
 *   - `event_type` e `description` sao APARADOS antes de medir, porque
 *     `validarEvento` fazia `.trim()` antes de testar o formato/comprimento:
 *     `"  logout  "` era aceito e uma `description` de 2.000 com espaco
 *     sobrando tambem. O `.trim()` do Zod transforma antes de medir, entao mede
 *     o mesmo texto de antes e ja recusa "   " sozinho (um erro so por campo).
 *   - `severity` NAO e aparado, medido no handler: `texto(corpo.severity)` ia
 *     direto para o `includes` da lista, sem `.trim()`, logo `" info "` ja era
 *     recusado. Apara-lo aqui passaria a ACEITAR o que era recusado.
 *   - `ip_address` e `user_agent` tambem nao sao aparados: o teto media o texto
 *     CRU (`ip.length`), entao 45 espacos era aceito e continua sendo. O `.min(1)`
 *     reproduz o `!ip`/`!ua` do handler, que recusava texto vazio.
 *   - `metadata` so tem teto de tamanho SERIALIZADO (`JSON.stringify(...).length`),
 *     como era. O interior nao e tipado: o handler nao le uma chave sequer, so
 *     repassa para a coluna `jsonb`. Uma ressalva MEDIDA: `z.record()` reemite o
 *     objeto chave a chave, entao o que vai para a coluna e a COPIA, nao a
 *     referencia crua do `JSON.parse`. Corpo
 *     `{"event_type":"logout","description":"x","metadata":{"__proto__":{"a":1}}}`:
 *     antes gravava `{"__proto__":{"a":1}}`, agora grava `{}` — os dois aceitam
 *     (200), nenhum corpo passou a ser recusado, e a copia e o lado seguro.
 *     Nenhum emissor do repo manda essa chave.
 *   - o corpo nao tem teto de bytes porque o handler nunca teve um
 *     (`req.json()` cru, sem `lerCorpoCru`): inventar um aqui recusaria corpo
 *     que hoje entra.
 *
 * `.passthrough()`: chave fora dessa lista nunca foi lida nem derrubou a
 * requisicao; recusa-la agora quebraria quem ja manda campo a mais.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * O `event_type` NAO e enum fixo: nao ha check na tabela `security_events` e a
 * UI manda rotulo novo sem deploy da function. O que se cobra e o formato —
 * minusculo com underscores, de 2 a 64 — porque e o que mantem a coluna
 * grepavel e o alerta legivel.
 */
export const EVENT_TYPE_PATTERN = /^[a-z][a-z0-9_]{1,63}$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Unica fonte dos tetos: as copias que viviam em `index.ts` sairam com o `validarEvento`. */
export const MAX_DESCRIPTION = 2_000;
export const MAX_METADATA_BYTES = 8_192;
export const MAX_USER_AGENT = 512;
export const MAX_IP = 45;
export const SEVERIDADES = ["info", "warning", "critical"] as const;

export const v1 = z
  .object({
    event_type: z
      .string()
      .trim()
      .regex(
        EVENT_TYPE_PATTERN,
        "event_type precisa ter de 2 a 64 caracteres, minusculo, letras/numeros/underscore",
      ),
    // `.min` e `.max` no mesmo campo nao geram dois erros: sao excludentes
    // (texto vazio so fere o minimo; texto de 2.001 so fere o teto), entao o
    // envelope sai com UM objeto em `fields` por campo, que e o que o front usa
    // para apontar a mensagem no formulario.
    description: z
      .string()
      .trim()
      .min(1, "description nao pode ser vazia")
      .max(MAX_DESCRIPTION, `description ate ${MAX_DESCRIPTION} caracteres`),
    // `.nullish()` e nao `.optional()`: `validarEvento` tratava `undefined` e
    // `null` igual (`!== undefined && !== null`), entao quem serializa ausencia
    // como `null` tinha o evento processado — com `.optional()` passaria a
    // receber 422.
    severity: z
      .enum(SEVERIDADES, {
        errorMap: () => ({
          message: `severity precisa ser uma de: ${SEVERIDADES.join(", ")}`,
        }),
      })
      .nullish(),
    user_id: z
      .string()
      .regex(UUID_PATTERN, "user_id precisa ser uuid")
      .nullish(),
    ip_address: z
      .string()
      .min(1, "ip_address invalido")
      .max(MAX_IP, "ip_address invalido")
      .nullish(),
    user_agent: z
      .string()
      .min(1, `user_agent ate ${MAX_USER_AGENT} caracteres`)
      .max(MAX_USER_AGENT, `user_agent ate ${MAX_USER_AGENT} caracteres`)
      .nullish(),
    metadata: z
      .record(z.unknown())
      .superRefine((valor, ctx) => {
        // O teto era medido no texto serializado, nao em chaves nem em
        // profundidade. `superRefine` com um `return` por problema: `.refine`
        // encadeado nao aborta e sairiam dois objetos com o mesmo `path`.
        if (JSON.stringify(valor).length > MAX_METADATA_BYTES) {
          ctx.addIssue({
            code: z.ZodIssueCode.too_big,
            maximum: MAX_METADATA_BYTES,
            type: "string",
            inclusive: true,
            message: `metadata ate ${MAX_METADATA_BYTES} bytes serializados`,
          });
          return;
        }
      })
      .nullish(),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
