# 11.9 — CODEOWNERS

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Confirmado por `ls .github/CODEOWNERS CODEOWNERS docs/CODEOWNERS` em main @ 2850362: os três dão 'No such file or directory'. `git log --oneline 99ca866..HEAD -- .github/CODEOWNERS` vazio (nenhum commit desde a auditoria tocou o caminho). docs/audit/2026-11-20_funcionalidades_nao_implementadas.md:297 ('| 11.9 | CODEOWNERS | Não existe. |') e a linha-resumo da seção (:45, 'sem CODEOWNERS') seguem válidas.
- **Falta (2026-11-29)**: Criar `.github/CODEOWNERS` cobrindo pelo menos `supabase/migrations/`, `.github/workflows/` e `supabase/functions/`. Arquivo em `.github/` -> PR fica aberta para o dono; sem revisor obrigatório na branch protection, o efeito é só pedido automático de revisão (o dono escolhe os donos de cada área).
- **Resolução (2026-12-02)**: `.github/CODEOWNERS` criado, cobrindo `supabase/migrations/`,
  `supabase/rollbacks/`, `supabase/config.toml`, `supabase/functions/`, `.github/`, `AGENTS.md`,
  `CLAUDE.md` e `docs/agentes/`, com `@adm01-debug` como dono (o dono do repositório) e um padrão `*`
  para o resto.
- **Efeito real, sem ilusão**: a branch protection da `main` **não exige revisor**
  (`scripts/ci/github-settings-baseline.json`), então o arquivo só faz o GitHub **pedir** revisão —
  não bloqueia merge. Para bloquear, o dono liga "Require review from Code Owners" na branch
  protection; isso é mudança de settings e fica com ele. O comentário no topo do arquivo registra isso.
