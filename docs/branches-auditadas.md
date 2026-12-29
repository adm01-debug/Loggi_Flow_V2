# Branches: veredito da auditoria (28/12/2026)

Varredura das **2.263 branches remotas** por `git merge-tree --write-tree main <branch>`
seguido de `git diff --numstat main <arvore-resultante>`. O merge-tree calcula o resultado
do merge sem tocar no worktree: se o diff contra a main vem vazio, a branch **não tem nada
que a main já não tenha** — qualquer squash, rebase ou reescrita anterior fica coberto.

## Sem efeito no merge — 30 branches

Nada a recuperar. Seguro descartar.

## Com efeito no merge — 61 branches

61 tinham diff não vazio. 58 são o histórico de PRs que existem (abertas, mergeadas ou
fechadas com o conteúdo preservado em outra PR) — rastreáveis, não precisam de ação.
As 3 restantes, sem PR nenhuma, foram inspecionadas linha a linha:

| Branch | Veredito |
|---|---|
| `claude/fix-baseline-dos-checks-271227-1200` | 1 linha de comentário idêntica à que a #1387 já traz (`allow_auto_merge=true`). Sem conteúdo próprio. |
| `claude/fix-plano150-lote2-261226-1656` | Só marcadores de conflito não resolvidos (`<<<<<<< main`) em `Index.tsx`, `MapaRotas.tsx`. As linhas da main são as boas. **Descartar** — mergear quebraria o build. |
| `resgate/20261223/_deno111-refs-heads-claude-feat-estados-erro-loading-...` | Diff é o texto da main com `useSessionStorage` trocado por `useLocalStorage`, aspas simples no lugar de duplas e um "✅" perdido na tabela 029. **Regressão** em 3 arquivos. Sem conteúdo próprio. |

As branches `contexto` e `resgate/20261223/contexto-b3356c3` dão conflito no merge-tree e
não são ancestrais de nada: são snapshots locais (`wip`), não trabalho de feature.

## Trabalho que já foi recuperado

As branches com conteúdo real e sem PR viraram as PRs #1459 a #1466:

- #1459 — 3 migrations de banco (prêmio, desempenho, entrega) + rollbacks
- #1460 — `SearchInput`, `ExportButton`, `DeleteButton`, `useBulkActions`, `useImportData`, `useSearch`
- #1461 — `ConvidarUsuarioDialog`, `useGestaoUsuarios`, edge `gerenciar-usuarios`
- #1462 — validade da cotação Braspress
- #1463 — painéis Melhor Envio
- #1464 — telas de transportadora e LGPD
- #1465 — `edgeClient`
- #1466 — `MFAEnroll` + teste (não existia em nenhum lugar da main)

E a #1417 trouxe o grupo `codeql-action` do `.github/dependabot.yml`, que a main não tinha.
