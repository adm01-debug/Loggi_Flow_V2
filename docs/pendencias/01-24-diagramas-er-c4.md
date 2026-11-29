# 1.24 — Diagramas ER/C4 e supabase.tf

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: docs/infra/supabase.tf inexistente; ER_DIAGRAM.md parcial.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Conferido por mim. git log 99ca866..HEAD não mostra nenhum commit em docs/ER_DIAGRAM.md, docs/ARCHITECTURE_C4.md ou docs/infra/. docs/ER_DIAGRAM.md:56-57 ainda traz 'jsonb old_record' e 'jsonb new_record', enquanto o banco real tem old_data e new_data (origin/contexto:docs/contexto/supabase/tables/public/audit_logs.md:24-25, com índices GIN em :49-50). docs/ARCHITECTURE_C4.md:8 diz 'Supabase[Lovable Cloud / Supabase]' e :33 diz 'subgraph Backend [Lovable Cloud]'. docs/infra/supabase.tf:18-20 continua com 'resource "lovable_project" "logiflow"' e var.lovable_project_id. Nenhum arquivo em .github/workflows cita supabase.tf ou terraform.
- **Falta (2026-11-29)**: 1) Corrigir docs/ER_DIAGRAM.md:56-57 para old_data e new_data, ou apontar origin/contexto docs/contexto/supabase/relationships.md como fonte do ER. 2) Atualizar docs/ARCHITECTURE_C4.md:8,33 para Supabase Cloud jvfhclubfpxrtrrazrgr com Vercel. 3) Apagar docs/infra/supabase.tf ou marcá-lo como ilustrativo, já que não é IaC aplicada.
