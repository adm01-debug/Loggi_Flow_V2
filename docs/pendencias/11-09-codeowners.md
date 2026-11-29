# 11.9 — CODEOWNERS

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por `ls .github/CODEOWNERS CODEOWNERS docs/CODEOWNERS` em main @ 2850362: os três dão 'No such file or directory'. `git log --oneline 99ca866..HEAD -- .github/CODEOWNERS` vazio (nenhum commit desde a auditoria tocou o caminho). docs/audit/2026-11-20_funcionalidades_nao_implementadas.md:297 ('| 11.9 | CODEOWNERS | Não existe. |') e a linha-resumo da seção (:45, 'sem CODEOWNERS') seguem válidas.
- **Falta (2026-11-29)**: Criar `.github/CODEOWNERS` cobrindo pelo menos `supabase/migrations/`, `.github/workflows/` e `supabase/functions/`. Arquivo em `.github/` -> PR fica aberta para o dono; sem revisor obrigatório na branch protection, o efeito é só pedido automático de revisão (o dono escolhe os donos de cada área).
