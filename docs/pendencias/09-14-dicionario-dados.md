# 9.14 — Dicionário de dados

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por leitura direta: docs/data/dicionario.md:1 diz 'gerado do catálogo em 2026-08-31' e tem 101 seções '## ' (grep -c); user_panel_preferences não aparece nele (grep vazio) mas está em src/integrations/supabase/types.ts:5225. git log 99ca866..HEAD -- docs/data/dicionario.md não retorna nenhum commit. Em contraste, origin/contexto:docs/contexto/supabase/README.md confirma 134 tabelas/1433 colunas ao vivo, e git ls-tree origin/contexto docs/contexto/supabase/tables lista 135 arquivos. .github/workflows/contexto-ia.yml:44 tem cron '7 * * * *' (hourly, minuto 7) regerando esse snapshot. grep 'dicionario' em .github/workflows, scripts/ e package.json não acha nada.
- **Falta (2026-11-29)**: Mesmo do veredito do outro agente: remover ou marcar docs/data/dicionario.md como substituído, apontando para origin/contexto:docs/contexto/supabase/tables/<schema>/<tabela>.md.
