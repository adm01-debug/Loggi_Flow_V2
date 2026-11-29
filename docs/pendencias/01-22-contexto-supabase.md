# 1.22 — Fonte docs/contexto/supabase (banco vivo)

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Pipeline de contexto para agentes.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: PARCIAL (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Conferido por mim. A fonte agora é gerada: origin/contexto@28138da ('1 fonte(s) regerada(s) @ main 2850362', 2026-11-28) tem 557 arquivos em docs/contexto/supabase/, e o 00-INDEX.md da branch mostra, na linha 'banco real', o estado 'ok · 0 min atrás'. O snapshot bate com o banco: tables/public/audit_logs.md:24-25 traz old_data e new_data. A doc continua desatualizada: docs/agentes/contexto-ia.md:45 ('## O que ainda falta ligar') e :47 ainda dizem que 'docs/contexto/supabase/ fica **vazia** até existir o secret SUPABASE_DB_URL'. A frase condicional em :70 ('Enquanto supabase/ estiver vazia...') continua aceitável. Os commits que tocaram esse arquivo depois da auditoria (#329, #431, #468) não removeram a seção. docs/contexto/regras/manual/ continua só com README.md e TEMPLATE-regras-de-negocio.md, sem nenhuma regra humana.
- **Falta (2026-11-29)**: Corrigir docs/agentes/contexto-ia.md:45-50: remover ou reescrever a seção 'O que ainda falta ligar', que afirma que a fonte do banco está vazia. Ponto à parte: as regras humanas em docs/contexto/regras/manual/*.md dependem de o dono ditar o conteúdo de negócio.
