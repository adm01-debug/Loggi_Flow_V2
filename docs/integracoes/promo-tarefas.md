# Cópia vendor do promo-tarefas (Loggi)

O Loggi usa o módulo `promo-tarefas` do `adm01-debug/promo-tarefas` para receber e despachar eventos
(`supabase/functions/eventos-inbox` e `eventos-despachante`). A pasta
`supabase/functions/_shared/promo-tarefas/` é **cópia fiel**: nada local mora nela.

## O que está travado agora

| Peça | Para quê |
| --- | --- |
| `.promo-tarefas.lock` | versão (hoje `0.19.12`), commit de origem e hash de cada arquivo copiado |
| `scripts/check-promo-tarefas.mjs` | recalcula os hashes e reprova edição local na cópia; com `--kit <raiz>` compara com o manifesto do kit e acusa `kit_atrasado` |
| `npm run validate:promo-tarefas` | roda a checagem local (passo do `ci-nexus.yml`) |

## O log das edges (sem desvio)

O kit expõe a costura `opts.logErro` em todos os handlers e cai em `console.error` só quando ninguém injeta
(`registradorDe`, em `_shared/promo-tarefas/http.ts`). As duas edges do Loggi injetam o `logErro` de
`_shared/logger.ts`, que passa pelo log estruturado e redige PII — então não há mais desvio na cópia: o
`http.ts` é a única exceção do gate `scripts/validate-no-console.mjs` e está documentada nele.

## Atualizar o kit

```bash
node <kit>/scripts/vendor-sync.mjs . --pastas=edge/_shared/promo-tarefas
node scripts/check-promo-tarefas.mjs --kit <kit>   # tem de dizer ok (lock + manifesto)
npm run validate:promo-tarefas                     # tem de dizer ok
npm run validate:no-console                        # tem de continuar verde
```

`--kit` é o modo que enxerga atraso: compara a cópia com `manifesto/<versao>.json` do kit e reprova
`kit_atrasado`, `hash_divergente` e `kit_sem_version`. O kit é privado, então no CI esse modo roda só quando
o secret `KIT_PROMO_TAREFAS_TOKEN` (fine-grained, contents:read em `adm01-debug/promo-tarefas`) existir; sem
ele o passo avisa (`::warning::`) em vez de fingir que conferiu.

## Escopo copiado

Só `edge/_shared/promo-tarefas`. O Loggi não tem `tarefas-inbox`, `tarefas-api` nem a tela do módulo; as
migrations-modelo do kit (`supabase/promo-tarefas/`) também não entram.
