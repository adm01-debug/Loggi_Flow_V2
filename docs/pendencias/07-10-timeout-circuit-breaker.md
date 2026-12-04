# 7.10 — Timeout/circuit breaker em chamadas externas

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: ADR 0005.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO na documentação (2026-12-02) — mensagem de circuito aberto implementada e limitação "por isolate" registrada no ADR 0005; tirar o estado do breaker da memória segue com o dono (custo/arquitetura)
- **Evidência (2026-11-29)**: `_shared/safeFetch.ts:106-112` (lido por completo): monta `doFetch` com `fetchWithTimeout(url, {...rest, timeout: timeout ?? 10_000})` e devolve `withCircuitBreaker(breakerKey, doFetch)`, com `breakerKey = circuitBreakerName ?? host` — timeout 10s + breaker por hostname confirmados. `grep -rln safeFetch supabase/functions` retorna 23 arquivos. Único fetch direto fora de `_shared` é `health-check/index.ts` (grep confirma), e a leitura do arquivo mostra `AbortSignal.timeout(5000)` no fetch interno de `/auth/v1/health` — é interno e já tem timeout de 5s, como afirmado. `predict-delays/index.ts` (trecho lido) chama `safeFetch(url, {circuitBreakerName: null, ...})` dentro de um `withCircuitBreaker("ai-gateway", ...)` externo — desliga o breaker interno do safeFetch como descrito. Mesmo padrão visto em outra função com `circuitBreakerName: null` (comentário 'breaker ... ja aplicado'). `_shared/circuitBreaker.ts:23-28` (lido): comentário '// Map to store state in-memory across Edge Function executions (transient)' seguido de `const registries = new Map<string, {...}>()` — estado só em memória, confirmado. `docs/adr/0005-resilience-strategy.md:20` tem exatamente a frase 'Serviço Temporariamente Indisponível' prometida; `grep -rn "Serviço Temporariamente Indisponível" src/` não encontra nada — mensagem não existe no front, confirmado. `grep -rln circuitOpen src/` retorna exatamente 3 hooks: useDelayPrediction.tsx, useEvolutionWhatsApp.tsx, useIntegrationValidation.tsx. `_shared/redis.ts` (lido) não importa nem usa circuitBreaker/safeFetch — cliente Upstash sem breaker, confirmado.
- **Falta (2026-11-29)**: 1) Mostrar a mensagem de serviço indisponível (ou equivalente) quando `circuitOpen` nos hooks que ainda não tratam, ou corrigir o ADR 0005:20 para não prometer uma UX que não existe. 2) Decidir se o estado do breaker deve sair da memória (ex. Upstash Redis) para valer entre instâncias, ou documentar no ADR que é por isolate.

## Execução (2026-12-02) — item 1 RESOLVIDO

As edges devolvem `{ circuitOpen: true }` com **status 200**, então
`supabase.functions.invoke` não devolve `error` e o hook seguia como se fosse
sucesso: a tela mostrava lista vazia ou zero, sem dizer que a integração estava
suspensa — exatamente a UX que o ADR 0005 promete e não existia.

- Novo `src/lib/circuitoAberto.ts`: `assertCircuitoFechado(dados, servico)` +
  `MENSAGEM_CIRCUITO_ABERTO`, com teste (`src/lib/circuitoAberto.test.ts`, 4 casos).
- Ligado em `useLalamoveOrders.tsx` (4 chamadas), `useMelhorEnvio.tsx`
  (helper `meApi` + health check) e `useLalamoveTracking.tsx` (2 chamadas).
  Os três já tinham `onError` com toast, então a mensagem chega ao usuário.
- `useDelayPrediction`, `useEvolutionWhatsApp` e `useIntegrationValidation` já
  tratavam; não foram tocados.

## Execução (2026-12-02) — item 2 fechado pela alternativa documental

O item 2 oferecia duas saídas: tirar o estado do breaker da memória **ou**
registrar no ADR que ele é por isolate. Foi feita a segunda, que não tem custo.

`docs/adr/0005-resilience-strategy.md` ganhou a seção "Limitação real: o disjuntor
é por isolate", com os números medidos: o estado mora num `Map` em memória
(`supabase/functions/_shared/circuitBreaker.ts:23-28`), então as 3 falhas
(`circuitBreaker.ts:19`) e os 30s de reset (`circuitBreaker.ts:20`) valem **por
instância**, não para o sistema — com N instâncias no ar o teto real é 3 × N
falhas e ~2 × N chamadas por minuto durante um incidente, e instância nova começa
fechada, sem memória do problema. A seção diz também por que não se pode prometer
"no máximo 3 falhas" a um parceiro, e qual seria o caminho para o estado
compartilhado (Upstash Redis, cliente já existe em
`supabase/functions/_shared/redis.ts`) com o custo que isso traz. Nenhuma linha de
código foi alterada.

**Falta (do dono)**: decidir se vale pagar por um disjuntor de verdade — estado
compartilhado no Upstash Redis, com 1 a 2 idas e voltas de rede a mais em toda
chamada externa, cobrança por comando e um ponto de falha novo. É custo e
arquitetura; até a decisão, o comportamento documentado é o atual (por isolate).
