# 9.14 — Dicionário de dados

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02) — arquivo marcado como substituído, com o caminho da fonte viva
- **Evidência (2026-11-29)**: Confirmado por leitura direta: docs/data/dicionario.md:1 diz 'gerado do catálogo em 2026-08-31' e tem 101 seções '## ' (grep -c); user_panel_preferences não aparece nele (grep vazio) mas está em src/integrations/supabase/types.ts:5225. git log 99ca866..HEAD -- docs/data/dicionario.md não retorna nenhum commit. Em contraste, origin/contexto:docs/contexto/supabase/README.md confirma 134 tabelas/1433 colunas ao vivo, e git ls-tree origin/contexto docs/contexto/supabase/tables lista 135 arquivos. .github/workflows/contexto-ia.yml:44 tem cron '7 * * * *' (hourly, minuto 7) regerando esse snapshot. grep 'dicionario' em .github/workflows, scripts/ e package.json não acha nada.
- **Falta (2026-11-29)**: Mesmo do veredito do outro agente: remover ou marcar docs/data/dicionario.md como substituído, apontando para origin/contexto:docs/contexto/supabase/tables/<schema>/<tabela>.md.

## Execução (2026-12-02) — RESOLVIDO

`docs/data/dicionario.md` abre agora com um aviso de **SUBSTITUÍDO**: foi gerado do catálogo em
**2026-08-31**, nenhuma automação o regera, e toda coluna criada ou removida desde então está errada ali
sem aviso. O aviso dá o comando da fonte viva
(`git show origin/contexto:docs/contexto/supabase/tables/public/<tabela>.md`) e aponta o índice com a
idade das fontes. O conteúdo histórico foi mantido.
