# 11.1 — Testes que testam a si mesmos

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Conferido linha a linha em 2026-11-29: tests/fuzzing/edge-functions.spec.ts (30 linhas) só testa regex de UUID e JSON.parse local, sem import de código de produção. tests/contracts/nexus-contracts.spec.ts importa só 'vitest' e 'zod', valida schemas Zod definidos no próprio arquivo (não contratos reais de edge function). tests/load/backend-stress.spec.ts só mede Promise.all de setTimeout aleatório, nenhuma chamada de rede/produção. tests/unit/modules-integrity.spec.ts:4-9 faz vi.mock de useMelhorEnvio/useRodonaves e nunca referencia os mocks nas 2 asserções (:13-26), que são aritmética pura de datas e Math.round. `git log --oneline 99ca866..HEAD -- <os 4 caminhos>` retornou vazio: nenhum commit tocou esses arquivos desde a auditoria original.
- **Falta (2026-11-29)**: Fazer os 4 specs importarem e exercitarem código de produção real (edges, contratos, hooks) ou removê-los; hoje inflam a contagem de testes em vitest.config.ts (include tests/**) sem cobrir nada.
- **Resolução (2026-12-02)**: os 4 specs passaram a exercitar código de produção, e um foi apagado.
  1. `tests/contracts/nexus-contracts.spec.ts` — definia os schemas Zod **dentro dele mesmo** e
     validava a si próprio. Agora importa os schemas reais de
     `supabase/functions/_shared/schemas/common.ts` e virou **gate de deriva** contra o enum do banco
     oficial (10 casos). Foi esse teste que fechou a ficha `09-11`.
  2. `tests/fuzzing/edge-functions.spec.ts` — testava uma regex de UUID escrita nele mesmo e um
     `JSON.parse` local. Agora joga 21 valores hostis nos validadores que **toda** edge function usa
     (`_shared/validate.ts`): `requireString`, `requireNumber`, `requireEnum`, `optionalString`
     (11 casos). **Achou defeito real** — ver abaixo.
  3. `tests/load/backend-stress.spec.ts` — media `Promise.all` de `setTimeout` aleatório e podia ficar
     vermelho por lentidão da máquina. Agora cobra o contrato do `mapWithLimit`
     (`supabase/functions/rodonaves-api/fallback.ts`), o limitador de concorrência real que evita
     estourar o rate limit do parceiro: pico de concorrência, ordem preservada, cada item uma vez,
     lista vazia, limite 0/negativo e propagação de erro (6 casos).
  4. `tests/unit/modules-integrity.spec.ts` — **apagado**. Fazia `vi.mock` de `useMelhorEnvio` e
     `useRodonaves` sem nunca referenciar os mocks, e as 2 asserções eram aritmética pura
     (`baseDate + 5 dias` e `Math.round`). Não havia função de produção correspondente para apontar:
     previsão de prazo real já tem teste próprio em `src/lib/freightForecast.test.ts`.
- **Defeito real achado pelo fuzz**: `requireNumber` fazia `Number(obj[field])` direto, e
  `Number(null)`, `Number("")`, `Number(false)` e `Number([])` são **0**, `Number(true)` é **1**.
  Com `{ min: 0 }`, um payload `"peso_kg": null` passava como **0 kg**
  (`smart-carrier-selection/parse.ts:47`), e `"volumes": []` como 0 volume. `BigInt`/`Symbol` ainda
  faziam `Number()` **lançar TypeError**, que vazaria como 500 em vez de 400. Corrigido: o tipo é
  conferido antes da conversão (número finito, ou string não vazia que converte para número finito) e
  a checagem passou a ser `Number.isFinite` em vez de `!isNaN` — `Infinity` também era aceito.
- **Testes de contrato ajustados pela mudança de auth (07-06)**: `cors-onda5.spec.ts` conta
  `new Response(` por função (whatsapp-notification 14→15, bitrix24-integration 21→22,
  accuracy-weekly-digest 7→8, execute-protocol 5→4), `execute-protocol-erro-interno.spec.ts` passou a
  cobrar `requireRole(req, ["admin"])` em vez do `auth.getUser` antigo, e
  `db-health-weekly-report-erro-provedor.spec.ts` teve a sentinela de fim de arquivo trocada
  (`\n});` → `\nDeno.serve(handler);`).
- **Verificado**: `npx vitest run` → **120 arquivos, 1070 passed, 19 skipped**; suíte Deno em
  103 passed · 0 failed · 52 ignored (deno 1.46.3, a versão da CI); budget 78/80.
