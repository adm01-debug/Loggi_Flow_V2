/**
 * Contrato v1 do `external-db-bridge`.
 *
 * Congela o corpo que o handler JA aceita hoje, e nada alem. Quem recusava ate
 * aqui era `requireEnum`/`requireString` de `_shared/validate.ts` mais o
 * `validarFiltros` local, todos respondendo `validationErrorResponse` — 422
 * tambem (`_shared/validate.ts:112`), mas no envelope antigo
 * `{error, field, message}`, um campo so e sem `version`/`requestId`. O schema
 * reproduz exatamente aquelas regras e passa a responder no envelope unico de
 * `_shared/contracts` (422 `VALIDATION_FAILED` com `fields[].path`).
 *
 * O que NAO entra aqui, medido campo a campo em `index.ts`:
 *   - `selectColumns`, `data`, `limit`, `offset`, `countMode`, `orderBy` e
 *     `ascending` sao lidos e repassados ao postgrest-js **sem nenhuma
 *     conferencia** (`index.ts:253-265`). Tipa-los recusaria corpo que hoje e
 *     aceito: medido que `limit: "10"` funciona (`offset + limit - 1` concatena
 *     e depois subtrai) e que `selectColumns: 123` segue para o `.select()`.
 *     Por isso o objeto e `.passthrough()` e esses campos ficam sem declaracao.
 *   - os ELEMENTOS de `filters`: quem confere coluna, operador e valor continua
 *     sendo `validarFiltros` (`index.ts:83`), que segue alcancavel para todo
 *     array. Duplicar as regras dele em Zod criaria duas verdades sobre o mesmo
 *     dado; aqui so entra o que ele checa primeiro (`Array.isArray`), porque
 *     essa recusa e a unica que vale para o corpo inteiro.
 *   - a allowlist de `table`/`rpcName` (`EXTERNAL_DB_ALLOWED_TABLES`/`_RPCS`):
 *     depende de `Deno.env`, e este arquivo e importado tambem pelo Node em
 *     `scripts/contracts/gen-openapi.mjs`. Segue em `index.ts`.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Unica fonte das acoes aceitas. Vivia em `index.ts` como `ALLOWED_ACTIONS`,
 * usada so pelo `requireEnum` que o schema substituiu — ficou aqui para nao
 * existir a mesma lista em dois arquivos.
 */
export const ACOES_PERMITIDAS = [
  "select",
  "insert",
  "update",
  "delete",
  "rpc",
] as const;

export type Acao = (typeof ACOES_PERMITIDAS)[number];

export const v1 = z
  .object({
    /**
     * Paridade com `requireEnum` (`_shared/validate.ts:97`), que chama
     * `requireString` antes de comparar: o valor chega APARADO ao `includes`.
     * Por isso `.trim()` antes do `.pipe(z.enum(...))` — medido com zod 3.22.4:
     * `{"action":" select "}` passava pelo `requireEnum` de hoje, e um
     * `z.enum(...)` seco o recusaria. O `.trim()` tambem cobre `"   "` sozinho,
     * entao sai UM erro por campo (`path: ["action"]`), nao dois.
     */
    action: z.string().trim().pipe(z.enum(ACOES_PERMITIDAS)),
    /**
     * Primeira linha de `validarFiltros` (`index.ts:84`): o que nao e array e
     * recusado em `filters`. `undefined` segue aceito porque o handler o troca
     * por `[]` (`index.ts:258`); `null` NAO entra em `.nullish()` porque
     * `validarFiltros(null)` ja recusava — e um 422 virando 422, nao um corpo
     * novo sendo barrado.
     */
    filters: z.array(z.unknown()).optional(),
  })
  .passthrough()
  .superRefine((corpo, ctx) => {
    // `table` e `rpcName` ficam FORA do `z.object` de proposito: so um dos dois
    // e lido por requisicao (`index.ts:267-299`), e o outro nunca foi conferido.
    // Declarar `rpcName: z.string()` recusaria `{action:"select", rpcName:123}`,
    // que hoje e aceito porque esse ramo nao le o campo.
    //
    // A regra reproduzida e a do `requireString` sem `opts`
    // (`_shared/validate.ts:28`): tem de ser string e nao pode ficar vazia
    // depois do `trim()`. SEM `.max(...)`: `index.ts:278,285` chama
    // `requireString(body, ...)` sem `opts`, e `_shared/validate.ts:41` so
    // compara comprimento quando `opts.maxLength` vem — medido, `table` com 500
    // caracteres e ACEITO pela validacao (quem o barra depois e a allowlist).
    // A funcao tambem nao tem teto de corpo (`index.ts:244` usa `req.json()`
    // cru), entao nao ha limite de onde herdar.
    const campo = corpo.action === "rpc" ? "rpcName" : "table";
    const valor = (corpo as Record<string, unknown>)[campo];
    if (typeof valor !== "string" || valor.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [campo],
        message: `${campo} is required and must be a non-empty string`,
      });
    }
  });

export type Input = z.infer<typeof v1>;

/**
 * Schema do corpo para o OpenAPI (`scripts/contracts/gen-openapi.mjs:54-57`).
 * O `v1` e um objeto frouxo com `superRefine`, e `table`/`rpcName` so existem
 * dentro dele: medido rodando o proprio caminho do gerador (zod-hook +
 * `z.toJSONSchema`, `io: "input"`), o `v1` sozinho publicava
 * `{"properties":{"action":{"type":"string"},"filters":{...}},"required":["action"]}`
 * — sem nenhum dos dois campos obrigatorios e com `action` como string solta em
 * vez do enum. Aqui ficam os DOIS ramos que o `superRefine` escolhe pela acao
 * aparada (`index.ts:267-299` le um campo por ramo).
 *
 * Os ramos seguem `passthrough` e sem teto de tamanho pelos mesmos motivos
 * medidos acima: `selectColumns`, `data`, `limit`, `offset`, `countMode`,
 * `orderBy` e `ascending` nao sao conferidos, e `requireString` era chamado sem
 * `opts.maxLength`. Publicar tipo ou teto para eles anunciaria recusa que nao
 * existe.
 */
const ACOES_COM_TABELA = ACOES_PERMITIDAS.filter(
  (acao) => acao !== "rpc",
) as unknown as [Acao, ...Acao[]];

export const v1OpenAPI = z.union([
  z
    .object({
      action: z.literal("rpc"),
      rpcName: z.string().trim().min(1),
      filters: z.array(z.unknown()).optional(),
    })
    .passthrough(),
  z
    .object({
      action: z.enum(ACOES_COM_TABELA),
      table: z.string().trim().min(1),
      filters: z.array(z.unknown()).optional(),
    })
    .passthrough(),
]);
