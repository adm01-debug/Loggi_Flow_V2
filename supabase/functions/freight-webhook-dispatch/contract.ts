/**
 * Contrato v1 do `freight-webhook-dispatch`.
 *
 * Congela o shape que o handler JA CONSOME hoje (`index.ts:39-43` declara
 * `CorpoPedido` com exatamente tres chaves, e nada mais do corpo e lido):
 * `event_type` e `payload` sao obrigatorios, `transportadora_id` e opcional
 * porque o handler ja o trata como ausente (`index.ts:96-99` o troca por `null`
 * quando nao vem string nao-vazia), e nesse caso so os endpoints globais
 * recebem o evento.
 *
 * `event_type` NAO e enum aqui, nem tem teto de tamanho, de proposito. A lista
 * aceita vive em `_shared/freightWebhookDispatch.ts:40-49` (`EVENTOS_ACEITOS`),
 * e e `eventoAceito` quem recusa valor fora dela com 400 `EVENTO_DESCONHECIDO`
 * — comportamento preservado. Medido: com `max(64)` no schema, um `event_type`
 * de 65 chars virava 422 `too_big` em vez do 400 do vocabulario, entao o teto
 * saiu: quem decide o vocabulario e a constante, e ela nao tem limite de
 * tamanho.
 *
 * `payload` e objeto livre (`z.record`), sem minimo de chaves: o handler aceita
 * `{}` hoje (`index.ts:101-107` so recusa ausente, nao-objeto e array), e
 * exigir chave aqui recusaria um corpo que ate agora era despachado. Tambem sem
 * teto de bytes: nenhum existe hoje no caminho desta funcao.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

export const v1 = z
  .object({
    // `.trim()` antes do `min(1)`: mede o texto aparado, como o
    // `requireString` das outras funcoes desta migracao, e ja recusa "   ".
    event_type: z.string().trim().min(1),
    /**
     * `z.unknown()`, nao `z.string().nullish()`: medido no handler com a rede
     * cortada, o corpo `{event_type:"entrega.criada",payload:{},
     * transportadora_id:12345}` passava da validacao e seguia para a consulta
     * (500 `FALHA_CONSULTA`) — mesmo com `false` e com `{id:"x"}`. O handler
     * troca por `null` TUDO que nao e string nao-vazia (`index.ts:96-99`), nao
     * so null/`""`/ausente, e com `transportadora_id` nulo o evento vai para os
     * endpoints globais cadastrados. Recusar aqui perderia esse despacho.
     */
    transportadora_id: z.unknown(),
    payload: z.record(z.unknown()),
  })
  // Chave extra nao derruba o despacho: o corpo vem de quem originou o evento
  // operacional (tela/edge interna) e pode carregar campo que esta funcao nao le.
  .passthrough();

export type Input = z.infer<typeof v1>;
