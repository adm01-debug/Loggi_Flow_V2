/**
 * Contrato v1 do `braspress-sync`.
 *
 * Congela o corpo que o handler JA aceita, sem apertar nada. Medido no
 * `index.ts` desta funcao antes da ligacao (bloco do POST): o corpo so e lido
 * para tirar `corpo?.envioId`, o valor so e usado quando
 * `typeof valor === "string"`, e a unica recusa que existia era 400
 * `ENVIO_ID_INVALIDO` quando esse texto nao casava com `UUID_ENVIO`.
 *
 * Por isso o schema recusa UM caso, e so ele: `envioId` como texto fora do
 * formato UUID (o texto vazio esta incluido). Continua aceitando, porque hoje e
 * aceito:
 *   - `envioId` ausente — e o modo em lote do cron, o uso principal da funcao;
 *   - `envioId` null ou de outro tipo (numero, objeto, array) — o handler
 *     ignorava o valor e seguia em lote. Recusar agora viraria 422 uma
 *     requisicao que hoje roda o lote inteiro;
 *   - qualquer outra chave — `.passthrough()`, porque o handler nao le nenhuma
 *     outra chave do corpo.
 *
 * `superRefine` com `return` em vez de `.refine` encadeado: um erro por campo,
 * para `fields[]` nunca trazer dois objetos com o mesmo `path`.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Unica fonte do formato do `envioId`. O `index.ts` importa daqui para checar o
 * `envioId` que chega pela QUERY (que o schema de corpo nao enxerga), em vez de
 * manter a mesma expressao em dois arquivos.
 */
export const UUID_ENVIO =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const v1 = z
  .object({
    // `z.unknown()` e nao `z.string().optional()`: o handler nao coage nem
    // recusa valor de outro tipo, ele IGNORA. Medido em 2026-12-27 com
    // `{"envioId":123}` e `{"envioId":null}`: os dois caem no modo em lote e
    // respondem 200/409, nunca 400.
    envioId: z.unknown().superRefine((valor, ctx) => {
      if (typeof valor !== "string") return;
      if (!UUID_ENVIO.test(valor)) {
        ctx.addIssue({
          code: z.ZodIssueCode.invalid_string,
          validation: "uuid",
          message: "envioId deve ser um UUID",
        });
      }
    }),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
