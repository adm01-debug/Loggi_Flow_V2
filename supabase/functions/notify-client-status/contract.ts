/**
 * Contrato v1 do `notify-client-status`.
 *
 * Congela o corpo que o handler JA consome hoje, e nada alem. Quem recusava ate
 * aqui era um `if (!entregaId)` solto no proprio `index.ts`, que respondia
 * `400 {success:false,error:"entrega_id required"}` — sem `version`, sem
 * `requestId` e sem apontar campo. O schema recusa o mesmo conjunto e passa a
 * responder no envelope unico de `_shared/contracts` (422 `VALIDATION_FAILED`
 * com `fields[].path`).
 *
 * O handler le exatamente dois campos do corpo: `entrega_id` (`index.ts:157`) e
 * `fase` (`index.ts:214`). Nenhum outro, dai o `.passthrough()`: o gatilho
 * `entregas_notify_client_status` manda o corpo montado pelo pg_net e qualquer
 * chave a mais sempre foi ignorada — recusa-la agora derrubaria requisicao que
 * hoje e aceita.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

export const v1 = z
  .object({
    /**
     * SEM `.max(...)`: esta funcao nunca teve teto de campo nem de corpo — a
     * unica recusa era a truthiness de `if (!entregaId)` e `index.ts:156` lia o
     * corpo com `req.json()` cru, sem `lerCorpoCru`. Teto que o handler nao
     * tinha nao se inventa aqui.
     *
     * SEM `.uuid()`, pelo mesmo motivo: o handler nunca conferiu formato. Medido
     * no catalogo em 2026-12-26: `entregas.id` e `uuid`, entao um id fora do
     * formato cai no erro do PostgREST (22P02) -> `throw error` (`index.ts:189`)
     * -> 500 `INTERNAL_ERROR`. Era assim antes e segue assim: o schema nao
     * antecipa essa recusa, so para de deixar passar o que nem texto e.
     *
     * `.trim()` ANTES de `min(1)`: o Zod transforma antes de medir, entao "   "
     * ja e recusado aqui sem um segundo `.refine` (um erro so por campo). Isso
     * nao tira aceitacao nenhuma — `"   "` passava pelo `if (!entregaId)` e
     * morria no 500 do uuid invalido.
     *
     * Tipo nao-texto (numero, objeto, array, `true`) tambem passava pelo
     * `if (!entregaId)` por ser truthy. Com a flag `whatsapp_notifications_enabled`
     * LIGADA — o estado medido no banco oficial em 2026-12-26 — esses corpos
     * seguem para `.eq("id", <nao-uuid>)` e terminam em 500: virar 422 muda o
     * formato de uma falha que ja existia, nao o conjunto do que e aceito.
     *
     * RESSALVA, nao item fechado: isso depende da flag em tempo de execucao.
     * Medido A/B em 2026-12-26 com a flag DESLIGADA, `{"entrega_id":12345}`,
     * `{}`, `[]`, `true` e `"   "` respondiam `200
     * {"success":true,"skipped":"flag_desligada"}`, porque o handler retorna
     * antes de tocar `entregas`; com o schema ligado respondem 422. Se o dono
     * desligar a flag, esses corpos passam de 200 para 422. Baixo na pratica —
     * quem chama e o gatilho `entregas_notify_client_status`, que manda uuid —, e
     * o caso esta versionado em `contract.test.ts` ("ressalva medida...") em vez
     * de so neste comentario.
     */
    entrega_id: z.string().trim().min(1, "entrega_id nao pode ser vazio"),
    /**
     * `z.unknown()` de proposito, e nao `z.string()`: `fasesDoEnvio`
     * (`index.ts:73-75`) so testa `if (faseInformada)` e converte com
     * `String(faseInformada)`. Medido com zod 3.22.4 em 2026-12-26: hoje
     * `{"fase":123}`, `{"fase":{}}` e `{"fase":null}` sao TODOS aceitos (o valor
     * vira texto, nao casa marco nenhum e o aviso sai pelo status generico),
     * entao tipar o campo recusaria corpo que hoje passa. Fica declarado como
     * documentacao do que o handler le, sem apertar nada; `fase` ausente
     * continua valido porque `ZodUnknown` aceita a chave ausente.
     */
    fase: z.unknown(),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
