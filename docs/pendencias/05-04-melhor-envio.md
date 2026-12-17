# 5.4 — Integração Melhor Envio parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: RESOLVIDO no codigo (2026-12-02) — itens 1 e 2 fechados; falta so' o dono criar o secret `MELHOR_ENVIO_CONTACT_EMAIL` (opcional: sem ele o comportamento e o de hoje)
- **Evidência (2026-11-29)**: supabase/functions/melhor-envio-api/index.ts:60-63 chama resolveMelhorEnvioAmbiente(MELHOR_ENVIO_SANDBOX, SUPABASE_URL) — ambiente decidido no servidor; linhas 79-84 ignoram o `useSandbox` do corpo e só logam quem ainda envia. requireRole confirmado: index.ts:6,48 (`requireRole(req, ["admin","user"])`); PR d9eb3cd (#511) existe. PR 9d8e0cc (#522) existe (etapa 008, ambiente no servidor). User-Agent com e-mail fixo confirmado literalmente em index.ts:95: `"User-Agent": "LogiFlow (adm04@promobrindes.com.br)"`. Contagem de `case "` no switch (linha 102): exatamente 34, enquanto docs/api/openapi.yaml:151 ainda diz `Proxy Melhor Envio (36 endpoints)` — divergência real e verificável.
- **Falta (2026-11-29)**: 1) Ler o e-mail de contato do User-Agent de um secret/env (ex. MELHOR_ENVIO_CONTACT_EMAIL) em vez do fixo em melhor-envio-api/index.ts:95 — decisão do dono sobre qual e-mail expor; 2) corrigir docs/api/openapi.yaml:151 de "36 endpoints" para 34 (contagem real de `case` no switch).

## Execução (2026-12-02) — item 2 RESOLVIDO

`docs/api/openapi.yaml` dizia "Proxy Melhor Envio (36 endpoints)". Medido com
`grep -oE 'case "[a-zA-Z]+"' supabase/functions/melhor-envio-api/index.ts | wc -l` → **34**. Corrigido,
com o comando no próprio texto para a próxima conferência.

**Falta (do dono)**: item 1 — ler o e-mail de contato do `User-Agent` de um secret
(`MELHOR_ENVIO_CONTACT_EMAIL`) em vez do fixo em `melhor-envio-api/index.ts:95`. Qual e-mail expor
publicamente é decisão do dono.

Nesta execução o hook ganhou de graça: `useMelhorEnvio.tsx` passou a avisar quando o circuit breaker
está aberto (ficha 07-10) e o estado compartilhado saiu para `src/hooks/logistics/melhorEnvioStore.ts`,
pagando 2 avisos de lint (`react-hooks/globals` e `max-lines`).

## Execucao (2026-12-02) — item 1 RESOLVIDO no codigo

`index.ts:95` mandava `"User-Agent": "LogiFlow (adm04@promobrindes.com.br)"` fixo. Agora
`index.ts:96` monta o header com `montarUserAgent(Deno.env.get("MELHOR_ENVIO_CONTACT_EMAIL"))` e o
helper novo `supabase/functions/melhor-envio-api/contato.ts` decide o valor: secret com conteudo
real manda o secret; secret ausente, vazio, so' espaco ou com placeholder manda
`CONTATO_PADRAO` — o **mesmo** endereco que ja' estava no codigo. Nenhum e-mail novo foi
introduzido e o comportamento de hoje nao muda enquanto o secret nao existir
(reuso de `_shared/secretConfig.ts:isSecretConfigured`, o mesmo guard do `MELHOR_ENVIO_TOKEN`).

`MELHOR_ENVIO_CONTACT_EMAIL` entrou no catalogo de secrets esperados
(`scripts/ops/set_missing_secrets.sh:35`, secao Transportadoras) — obrigatorio: o teste de CI
confere o catalogo contra todo `Deno.env.get` de `supabase/functions`.

Verificado nesta execucao:

- `/home/user/.deno1/bin/deno test --allow-all supabase/functions/melhor-envio-api/contato_test.ts`
  → `ok | 6 passed | 0 failed`. Com o comportamento antigo (helper ignorando o argumento) o mesmo
  arquivo da' `FAILED | 4 passed | 2 failed`, ou seja, o teste cobre a mudanca de verdade.
- `node --test scripts/ops/set-missing-secrets.unit.mjs` → `# pass 93 / # fail 0`. Sem a linha nova
  no catalogo: `# pass 92 / # fail 1`, com
  `faltando: ['MELHOR_ENVIO_CONTACT_EMAIL (lido em supabase/functions/melhor-envio-api/index.ts)']`.
- `npm run validate:no-console` → `No raw console.* calls in supabase/functions (142 files)`.
- `deno check` nos tres arquivos: zero erro em `contato.ts`, `contato_test.ts` e nas linhas tocadas.
  Os 4 erros `TS2322`/`TS2769` que aparecem sao herdados da `main` (`_shared/redis.ts:21` e
  `index.ts:118,359,379`, `level: 'WARN'`/`'ERROR'` fora do tipo `LogLevel`) — nao foram introduzidos
  aqui e seguem como divida.
- `npx eslint` nos tres arquivos: `supabase/functions/**` esta' na lista de ignore do ESLint
  (`File ignored because of a matching ignore pattern`), logo o orcamento de avisos nao se move.

**Falta (do dono)**: definir o secret, se e' para trocar o endereco. Sem isso nada muda e nada quebra.

```
export SUPABASE_ACCESS_TOKEN=sbp_...
sh scripts/ops/set_missing_secrets.sh --env-file ~/loggi-secrets.env --apply
```

(ou direto no painel: Supabase > projeto `jvfhclubfpxrtrrazrgr` > Edge Functions > Secrets,
`MELHOR_ENVIO_CONTACT_EMAIL`). Toma efeito no proximo deploy de `melhor-envio-api`.
