# Cópia vendor do promo-tarefas (Loggi)

O Loggi usa o módulo `promo-tarefas` do `adm01-debug/promo-tarefas` para receber e despachar eventos
(`supabase/functions/eventos-inbox` e `eventos-despachante`). A pasta
`supabase/functions/_shared/promo-tarefas/` é **cópia**: nada local mora nela.

## O que está travado agora

| Peça | Para quê |
| --- | --- |
| `.promo-tarefas.lock` | versão (hoje `0.19.1`), commit de origem e hash de cada arquivo copiado |
| `scripts/check-promo-tarefas.mjs` | recalcula os hashes e reprova edição local na cópia |
| `scripts/promo-tarefas-overlay.mjs` | reaplica o desvio de log do Loggi e reescreve o lock |
| `npm run validate:promo-tarefas` | roda a checagem (passo novo no `ci-nexus.yml`) |

## O desvio (por que não é cópia pura)

O kit usa `console.error` como fallback dos `opts.logErro`. Este repositório tem o gate
`scripts/validate-no-console.mjs`, que proíbe `console.*` em `supabase/functions` por causa de PII no log
da function. Sem desvio, o kit cru derruba a CI (6 ocorrências em `api.ts`, `eventos.ts`, `inbox.ts`).

O desvio é mínimo e registrado no lock (`desvios`): troca o fallback por `logErroPadrao`, de
`_shared/promo-tarefas/log.ts`, que grava por `_shared/logger.ts` (redige PII). Fica documentado para
subir ao kit: se o kit aceitar um logger injetável, o desvio some e o `overlay` passa a não ter o que fazer.

## Atualizar o kit

```bash
node <kit>/scripts/vendor-sync.mjs . --pastas=edge/_shared/promo-tarefas
node scripts/promo-tarefas-overlay.mjs     # reaplica o desvio + reescreve o lock
node scripts/check-promo-tarefas.mjs       # tem de dizer ok
npm run validate:no-console                # tem de continuar verde
```

O `overlay` aborta com mensagem clara se o kit mudou um dos trechos que ele troca — o ajuste é consciente,
nunca silencioso. `node scripts/promo-tarefas-overlay.mjs --check` é o modo do CI: confere o desvio e o lock.

## Escopo copiado

Só `edge/_shared/promo-tarefas`. O Loggi não tem `tarefas-inbox`, `tarefas-api` nem a tela do módulo; as
migrations-modelo do kit (`supabase/promo-tarefas/`) também não entram.
