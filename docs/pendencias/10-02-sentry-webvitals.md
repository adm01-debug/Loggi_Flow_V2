# 10.2 — Sentry / Web Vitals / tracing

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**:
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-05) — tracing, Web Vitals e `x-request-id` nas 12 funções que faltavam; o DSN no Vercel foi conferido e limpo (ver "Fechamento 2026-12-05")
- **Evidência (2026-11-29)**: Confirmado por leitura direta: src/main.tsx:9-17 segue exatamente igual — Sentry.init só roda `if (sentryDsn)`, sem browserTracingIntegration, só tracesSampleRate:0.1. package.json:87 só tem '@sentry/react': '^10.70.0', nenhuma dependência 'web-vitals'. supabase/functions/_shared/logger.ts:11 ainda só declara o campo `requestId?: string` no tipo, sem gerá-lo; cors.ts:11 só expõe o header x-request-id na allowlist CORS, sem lógica de propagação; o único outro uso de 'requestId' no repo é supabase/functions/send-password-reset/index.ts, que é id de registro do banco, não de tracing. git log 99ca866..HEAD -- src/main.tsx não retorna nenhum commit. Achado adicional (não muda o veredito): docs/qa/03-ACHADOS.md:381-382 e :5447-5451 mostram que VITE_SENTRY_DSN NÃO está configurado no Vercel (confirmado pelo dono) e que a PR #550 criou uma rota paralela via telemetry_logs (ErrorBoundary grava captureException e também telemetry_logs, visível em /admin/telemetria) — isso cobre captura de erro de UI, mas não implementa tracing/web-vitals/requestId, que é o que o item 10.2 pede.
- **Falta (2026-11-29)**: As mesmas três lacunas apontadas: (1) browserTracingIntegration() em src/main.tsx; (2) coletar Web Vitals (LCP/CLS/INP); (3) gerar/propagar x-request-id nas edge functions até o logger. Pré-requisito: dono confirmar DSN do Sentry no Vercel (hoje confirmadamente ausente, por docs/qa/03-ACHADOS.md:381).
- **Resolução parcial (2026-12-02)** — itens (1) e (2) da ficha, sem dependência nova:
  `src/main.tsx` tinha `tracesSampleRate: 0.1` **sem** `browserTracingIntegration()`. Sem a integração
  não existe transação de pageload/navegação para amostrar: o Sentry recebia só erro, e a configuração
  parecia medir performance sem medir nada. Com a integração ligada, o Sentry passa a criar as
  transações **e** a enviar os Web Vitals (LCP, CLS, INP) como medidas da transação de pageload — não
  precisa do pacote `web-vitals`.
  Segue **opt-in**: tudo dentro do `if (sentryDsn)`, então sem `VITE_SENTRY_DSN` nada é inicializado.
  Teste: `tests/contracts/sentry-tracing.spec.ts` (3 casos, incluindo o opt-in).
- **Resolução do item (3) (2026-12-02)** — `x-request-id` gerado, propagado e logado. Antes, o header
  existia em **um** lugar do repo (`supabase/functions/_shared/cors.ts:11`, só na allowlist de CORS):
  ninguém gerava, ninguém repassava, ninguém logava — não havia como ligar a reclamação de um usuário à
  linha de log da função que falhou.
  - **Navegador** → `src/lib/requestId.ts` (novo) + `src/integrations/supabase/client.ts`. O ponto único é
    o `fetch` do cliente Supabase (`global.fetch`): os **33 arquivos** que chamam `supabase.functions.invoke`
    passam por ele, nenhum chamador foi alterado. O header entra **só** em URL com `/functions/v1/`;
    REST/PostgREST fica de fora de propósito (o comentário P18 do arquivo: o CORS do PostgREST não aceita
    `x-request-id` e um header global quebraria toda consulta e RPC).
  - **Edge function** → `supabase/functions/_shared/requestId.ts` (novo): lê o header, recusa valor fora do
    formato (`/^[A-Za-z0-9._:-]{8,64}$/`, para não injetarem JSON falso na linha de log) e gera um `uuid`
    quando não vem. O id é estável por objeto `Request` (`WeakMap`) e fica ativo via `AsyncLocalStorage`.
  - **Log** → `supabase/functions/_shared/logger.ts` preenche `requestId` sozinho em **toda** linha da
    requisição; quem já passava `requestId` explícito continua tendo prioridade e, sem requisição em curso,
    o campo segue ausente (retrocompatível). Se o runtime não tiver `AsyncLocalStorage`, o campo fica vazio
    em vez de carregar o id de outra requisição — correlação errada é pior que nenhuma.
  - **Resposta** → `getCorsHeaders(req)` devolve o `x-request-id` e o registra para o logger. É o ponto por
    onde a função já passa, então **32 das 44** funções ganharam correlação sem uma linha alterada nelas.
    `Access-Control-Expose-Headers: x-request-id` entrou no CORS: sem ele o navegador recebe o header mas
    proíbe o front de lê-lo.
  - Testes (todos reprovam sem o fix — medido desligando as correções: 5 de 8 falhas no Deno, 3 de 3 no
    contrato): `supabase/functions/_shared/requestId.test.ts` (7), `logger.test.ts` (3), `cors.test.ts` (5),
    `src/lib/requestId.test.ts` (7, incluindo ponta a ponta pelo `FunctionsClient` real) e
    `tests/contracts/request-id-propagacao.spec.ts` (3).
  - Gates: `deno test --allow-all supabase/functions/` = **195 passed / 0 failed / 53 ignored** (as 44
    funções importam `logger.ts` e `cors.ts`: nenhuma quebrou); `npx vitest run tests/contracts src/lib/` =
    **1105 passed / 103 arquivos**; `npx tsc --noEmit` sem erro; `npx eslint` nos 4 arquivos de `src` sem
    aviso (orçamento intacto).
- **Falta**: o pré-requisito que não é código — **o DSN do Sentry não está configurado no Vercel**
  (`docs/qa/03-ACHADOS.md:381`), então o tracing e os Web Vitals dos itens (1) e (2) não saem do navegador
  até o dono configurar. O `x-request-id` do item (3) **não** depende disso: esses logs ficam no Supabase.
- **Segue do dono / próximo agente**: 12 das 44 funções não chamam `getCorsHeaders(req)` e por isso ainda
  não repetem o id no log nem na resposta — `accuracy-meta-monitor`, `ai-logistics-assistant`,
  `check-rate-limit`, `evolution-whatsapp`, `lalamove-api`, `lalamove-tracking`, `lalamove-webhook`,
  `lgpd-erase-user`, `predict-delays`, `predict-delays-scheduled`, `scheduled-reports`,
  `smart-carrier-selection` (em `supabase/functions/<nome>/index.ts`). Adoção é de uma linha por função:
  trocar `corsHeaders` por `getCorsHeaders(req)`, ou envolver o handler em
  `comRequestId(req, ...)` de `supabase/functions/_shared/requestId.ts`.

## Execucao (2026-12-05) - item 3 fechado: as 12 funcoes passaram a repetir o x-request-id

As doze listadas como pendentes montavam o CORS pela constante estatica `corsHeaders`, que nao tem acesso ao
`Request` e por isso nao gerava nem ecoava o `x-request-id`. Agora cada uma resolve
`const corsHeaders = getCorsHeaders(req);` na primeira linha do handler (ou do callback do `serve`) e usa essa
variavel no resto do corpo — nenhum outro trecho precisou mudar.

Funcoes: `accuracy-meta-monitor`, `ai-logistics-assistant`, `check-rate-limit`, `evolution-whatsapp`,
`lalamove-api`, `lalamove-tracking`, `lalamove-webhook`, `lgpd-erase-user`, `predict-delays`,
`predict-delays-scheduled`, `scheduled-reports`, `smart-carrier-selection`.

Unico caso que exigiu parametro extra: em `scheduled-reports`, `executarVencidos` e funcao separada e usava a
constante; passou a receber `corsHeaders` como segundo argumento (a request nao esta no escopo dela).

**Gate contra a volta:** `tests/contracts/cors-request-id-12.spec.ts` (37 testes) confere, por funcao, que o
import e o helper (nao a constante), que a chamada e `getCorsHeaders(req)` e que a resolucao vem antes do
`OPTIONS`. Prova da mutacao: trocar `lgpd-erase-user` de volta para a constante derruba **2 testes**; restaurado,
volta a 37/37.

**Validacao (saida real).**

```
~/.deno/bin/deno check <as 12>          -> 0 erro TS novo (lalamove-api tinha 6 erros na main, segue com 6)
deno test nas pastas das 12             -> 47 passed, 0 failed
npx tsc --noEmit                        -> limpo
npm run lint:budget                     -> All checks within budget (0/0, 0/0)
npx vitest run                          -> 162 arquivos / 1598 testes, todos passando
```

## Fechamento (2026-12-05) — as 12 funções repetem o `x-request-id`

A seção anterior ligou tracing e Web Vitals, mas 12 edge functions montavam a resposta de CORS pela
constante estática `corsHeaders` — sem receber o `Request`, não tinham como gerar nem repetir o
`x-request-id`. Resultado: um erro nessas funções podia ser registrado sem o identificador que liga o log do
servidor ao erro visto pelo usuário.

**Correção (PR #614, mergeada em `4483f9a0a`)** — nas 12 funções, a constante virou
`const corsHeaders = getCorsHeaders(req);` na primeira linha do handler: `accuracy-meta-monitor`,
`ai-logistics-assistant`, `check-rate-limit`, `evolution-whatsapp`, `lalamove-api`, `lalamove-tracking`,
`lalamove-webhook`, `lgpd-erase-user`, `predict-delays`, `predict-delays-scheduled`, `scheduled-reports`,
`smart-carrier-selection`. Em `scheduled-reports`, `executarVencidos` é função fora do handler e passou a
receber `corsHeaders` por parâmetro.

**Verificado:**

| Checagem                                                      | Resultado                                                                                 |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `tests/contracts/cors-request-id-12.spec.ts` (novo)           | **37 testes, 37 pass**                                                                    |
| Mutação: `lgpd-erase-user` volta para a constante             | **2 failed** / 35 passed                                                                  |
| Mutação revertida                                             | **37 passed**                                                                             |
| `deno check` nas 12                                           | 0 erro TS novo (`lalamove-api` mantém os 6 herdados da `main`, idênticos com `git stash`) |
| `deno test` nas pastas das 12                                 | **47 passed**, 0 failed                                                                   |
| `npx tsc --noEmit` / `npm run lint:budget` / `npx vitest run` | limpo / dentro do orçamento / 162 arquivos, 1598 testes                                   |

**O DSN no Vercel:** conferido e resolvido na mesma rodada pela limpeza de environment variables (#612). O
build do Vite lê exatamente 5 variáveis — medidas com
`grep -rhoE "import\.meta\.env\.[A-Z0-9_]+" src vite.config.ts | sort -u` — e `VITE_SENTRY_DSN` está entre
elas, presente em produção. As outras 34 variáveis que existiam no projeto eram lixo (segredos de servidor,
`NEXT_PUBLIC_*` de uma integração antiga e chaves de serviços nunca usados); foram apagadas e o bundle
servido depois disso não contém nenhuma delas.
