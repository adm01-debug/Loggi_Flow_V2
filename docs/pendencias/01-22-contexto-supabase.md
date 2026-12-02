# 1.22 — Fonte docs/contexto/supabase (banco vivo)

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Pipeline de contexto para agentes.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (doc 2026-12-02) — a seção que dizia "fonte vazia" foi substituída pela medição
- **Evidência (2026-11-29)**: Conferido por mim. A fonte agora é gerada: origin/contexto@28138da ('1 fonte(s) regerada(s) @ main 2850362', 2026-11-28) tem 557 arquivos em docs/contexto/supabase/, e o 00-INDEX.md da branch mostra, na linha 'banco real', o estado 'ok · 0 min atrás'. O snapshot bate com o banco: tables/public/audit_logs.md:24-25 traz old_data e new_data. A doc continua desatualizada: docs/agentes/contexto-ia.md:45 ('## O que ainda falta ligar') e :47 ainda dizem que 'docs/contexto/supabase/ fica **vazia** até existir o secret SUPABASE_DB_URL'. A frase condicional em :70 ('Enquanto supabase/ estiver vazia...') continua aceitável. Os commits que tocaram esse arquivo depois da auditoria (#329, #431, #468) não removeram a seção. docs/contexto/regras/manual/ continua só com README.md e TEMPLATE-regras-de-negocio.md, sem nenhuma regra humana.
- **Falta (2026-11-29)**: Corrigir docs/agentes/contexto-ia.md:45-50: remover ou reescrever a seção 'O que ainda falta ligar', que afirma que a fonte do banco está vazia. Ponto à parte: as regras humanas em docs/contexto/regras/manual/*.md dependem de o dono ditar o conteúdo de negócio.

## Execução (2026-12-02) — RESOLVIDO

`docs/agentes/contexto-ia.md` tinha a seção "O que ainda falta ligar" afirmando que
`docs/contexto/supabase/` fica **vazia** até existir o secret `SUPABASE_DB_URL`. Medido com
`git ls-tree origin/contexto:docs/contexto/supabase`: a pasta tem `cron.md`, `cron-runs.md`, `auth.md`,
`edge-functions.md`, `extensions.md`, `tables/` e `manifest.json` — a introspecção roda.

Essa frase tinha custo real: foi ela que levou agente a desconfiar da fonte oficial do banco e usar
`codigo/banco.json`, de onde saiu o falso positivo "36 tabelas sem RLS". A seção agora se chama "A
fonte do banco está ligada", diz como medir e remete ao plano B do `AGENTS.md`.

As regras humanas em `docs/contexto/regras/manual/*.md` seguem dependendo do dono ditar o conteúdo de
negócio — isso não mudou.
