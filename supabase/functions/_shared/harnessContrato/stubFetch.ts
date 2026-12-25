/**
 * `fetch` falso para os contratos de harness (etapas 088/103).
 *
 * Os testes setam `SUPABASE_URL` para um host inexistente
 * (`https://teste.supabase.co`), mas varios handlers falam com o PostgREST
 * antes de recusar — `checkRateLimit` le e grava `rate_limit_logs`, por
 * exemplo. Com o `fetch` real cada uma dessas chamadas ia a DNS, esperava o
 * timeout e somava ~15 s por teste: `envelopeDeErro.test.ts` sozinho levava
 * 9m54s e `casosComuns.test.ts` outro tanto, o que estourava o
 * `timeout-minutes` do `quality-gate` (medido em 2026-12-24).
 *
 * A resposta imita o PostgREST: lista vazia no corpo (nada bloqueado, contagem
 * zero) e `Content-Range: 0-0/0`, para `.select(..., { count: "exact",
 * head: true })` ler zero em vez de `null`. E o estado de um projeto limpo.
 */
const fetchOriginal = globalThis.fetch;

export function stubarFetch(): void {
  globalThis.fetch = (() =>
    Promise.resolve(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "content-range": "0-0/0",
        },
      }),
    )) as typeof fetch;
}

export function restaurarFetch(): void {
  globalThis.fetch = fetchOriginal;
}
