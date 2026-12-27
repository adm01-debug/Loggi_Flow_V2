/**
 * Contrato v1 de entrada do `carrier-gateway`.
 *
 * Congela o corpo que o handler JA aceita hoje. Ate aqui quem recusava era o
 * roteador puro (`_shared/carrierGateway.ts`), com 400 `carrier_desconhecido` e
 * 400 `operacao_invalida` em envelope proprio; o CONJUNTO recusado continua o
 * mesmo — so o formato da recusa passa a ser o 422 `VALIDATION_FAILED` com
 * `fields[].path`.
 *
 * O que foi MEDIDO no roteador e reproduzido aqui:
 *  - `carrier` e `operation` passam por `texto()`
 *    (`_shared/carrierGateway.ts:89-91`), que faz `trim().toLowerCase()` ANTES
 *    de comparar. Consequencia medida: `" BRASPRESS "` era ACEITO, e um
 *    `z.enum` seco passaria a recusa-lo. Por isso o `.transform()` com
 *    `trim+toLowerCase` antes do `.pipe(z.enum(...))` — o Zod normaliza antes de
 *    medir, igual ao handler.
 *  - valor nao-texto virava `""` em `texto()` e ja era recusado: `null`, numero,
 *    array e objeto seguem recusados, agora com o campo nomeado em `fields[]`.
 *  - texto vazio e `"   "` ja eram recusados pelo mesmo caminho; o `.transform()`
 *    cobre os dois sem `.refine` extra, entao sai UM erro por campo.
 *  - as listas nao sao copiadas: os slugs saem de `DEFAULT_CARRIER_ADAPTERS` e as
 *    operacoes de `CARRIER_OPERATIONS`. Copiar aqui faria transportadora nova
 *    (ou operacao nova) ser recusada pelo schema enquanto o roteador a aceita.
 *
 * O que o schema NAO aperta, porque o handler tambem nao aperta:
 *  - `payload`: o gateway nao le nada dentro dele; quem valida e o adaptador da
 *    transportadora (`_shared/carrierRegistry.ts`), que recusa em envelope
 *    proprio (`payload_invalido`, `pedido_sem_id`). Tipar o interior aqui
 *    recusaria cotacao que a Braspress aceita hoje.
 *  - `dryRun`: lido como `args.body.dryRun === true`
 *    (`_shared/carrierGateway.ts:245`). Qualquer tipo entra e so `true` liga o
 *    modo — `z.boolean()` passaria a recusar `"sim"`, que hoje vale `false`.
 *  - `idempotencyKey`: lido como `typeof informada === "string" ? trim : ""`
 *    (`_shared/carrierIdempotency.ts:58`). Tipo errado hoje equivale a AUSENCIA,
 *    nao a recusa. `z.unknown()` ja aceita `null`, entao `.nullish()` seria
 *    redundante.
 *  - `.passthrough()`, sem `.strict()`: o handler repassa `{ ...pedido }` e le
 *    so os quatro campos acima; chave extra nunca derrubou a requisicao.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import {
  CARRIER_OPERATIONS,
  type CarrierSlug,
} from "../_shared/carrierAdapter.ts";
import { DEFAULT_CARRIER_ADAPTERS } from "../_shared/carrierRegistry.ts";

/**
 * Transportadoras atendidas, na ordem do registro da function. Tupla porque
 * `z.enum` exige ao menos um valor em tempo de tipo; o conteudo e o mesmo array
 * que o `index.ts` passa para `routeCarrierRequest`.
 */
export const CARRIER_SLUGS = DEFAULT_CARRIER_ADAPTERS.map(
  (adapter) => adapter.slug,
) as [CarrierSlug, ...CarrierSlug[]];

/** Mesma normalizacao de `texto()` no roteador: apara e baixa a caixa. */
const comoNoRoteador = (valor: string): string => valor.trim().toLowerCase();

const transportadora = z
  .string({
    required_error: "carrier e obrigatorio",
    invalid_type_error:
      "carrier precisa ser o slug da transportadora, em texto",
  })
  .transform(comoNoRoteador)
  .pipe(
    z.enum(CARRIER_SLUGS, {
      errorMap: () => ({
        message: `carrier precisa ser uma destas: ${CARRIER_SLUGS.join(", ")}`,
      }),
    }),
  );

const operacao = z
  .string({
    required_error: "operation e obrigatorio",
    invalid_type_error: "operation precisa ser o nome da operacao, em texto",
  })
  .transform(comoNoRoteador)
  .pipe(
    z.enum(CARRIER_OPERATIONS, {
      errorMap: () => ({
        message: `operation precisa ser uma destas: ${CARRIER_OPERATIONS.join(", ")}`,
      }),
    }),
  );

export const v1 = z
  .object({
    carrier: transportadora,
    operation: operacao,
    /** Repassado cru ao adaptador; quem valida o conteudo e a transportadora. */
    payload: z.unknown(),
    /** So `true` liga o modo; qualquer outro valor ja valia `false`. */
    dryRun: z.unknown(),
    /** Texto vale como chave; qualquer outro tipo ja valia como ausente. */
    idempotencyKey: z.unknown(),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
