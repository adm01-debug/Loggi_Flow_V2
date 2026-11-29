# 10.7 — Staging

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**:
- **Estado real**: verificar na execução.
- **Status**: DEPENDE_DONO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por leitura direta: AGENTS.md:87 ('Não há staging.'); docs/agentes/banco.md:14-16 (dev server aponta para produção); scripts/seed/README.md:36 ('Não existe staging'); tests/e2e/README.md:74 ('Nao existe staging: a suite roda contra producao'); docs/qa/01-INVENTARIO.md linha S5 e tabela Produção/Preview/Staging (Preview aponta para o MESMO Supabase de produção). `grep -rniE 'staging|homologa|preview' .github/workflows/*.yml vercel.json supabase/config.toml` não retornou nenhuma ocorrência — nenhum workflow, vercel.json ou config.toml cita staging/homologação/preview separado. `git log --oneline 99ca866..HEAD -- AGENTS.md docs/agentes/banco.md` não mostra nenhum commit criando staging.
- **Falta (2026-11-29)**: Decisão do dono sobre custo/arquitetura: criar (ou não) um segundo projeto Supabase de teste e um ambiente de preview no Vercel ligado a ele, com segredos próprios. Sem essa decisão de negócio não há o que fazer no código.
