# 10.5 — Runbooks apontam para infra errada

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**:
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: `git log --oneline 99ca866..HEAD -- docs/RUNBOOK_BACKUP.md docs/INCIDENT_PLAYBOOK.md docs/RUNBOOK_DB_PERFORMANCE.md docs/DISASTER_RECOVERY.md` retornou vazio (nenhum commit tocou esses 4 arquivos). Lido ao vivo: RUNBOOK_BACKUP.md:26 'Acessar o Dashboard do Lovable Cloud -> Connectors -> Database'; INCIDENT_PLAYBOOK.md:7 'Checar dashboard do Supabase e Cloudflare'; RUNBOOK_DB_PERFORMANCE.md:31 'usar tool supabase--db_health via Lovable'; DISASTER_RECOVERY.md:4,8,10,11 citam RPO 'by Lovable/Supabase', 'Lovable Cloud manages core infrastructure', redeploy 'via Lovable interface', DNS 'Lovable Cloud dashboard'. Produção real é Supabase jvfhclubfpxrtrrazrgr + Vercel (AGENTS.md).
- **Falta (2026-11-29)**: Reescrever os 4 runbooks para a infra real: restore pelo painel Supabase jvfhclubfpxrtrrazrgr, status Supabase+Vercel, health via MCP/RPCs get_wal_health/get_transaction_health, redeploy de edges via deploy-functions.yml, DNS/front pelo projeto Vercel loggi-flow-v2.
