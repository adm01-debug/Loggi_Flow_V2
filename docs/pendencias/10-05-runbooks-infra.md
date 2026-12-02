# 10.5 — Runbooks apontam para infra errada

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**:
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: `git log --oneline 99ca866..HEAD -- docs/RUNBOOK_BACKUP.md docs/INCIDENT_PLAYBOOK.md docs/RUNBOOK_DB_PERFORMANCE.md docs/DISASTER_RECOVERY.md` retornou vazio (nenhum commit tocou esses 4 arquivos). Lido ao vivo: RUNBOOK_BACKUP.md:26 'Acessar o Dashboard do Lovable Cloud -> Connectors -> Database'; INCIDENT_PLAYBOOK.md:7 'Checar dashboard do Supabase e Cloudflare'; RUNBOOK_DB_PERFORMANCE.md:31 'usar tool supabase--db_health via Lovable'; DISASTER_RECOVERY.md:4,8,10,11 citam RPO 'by Lovable/Supabase', 'Lovable Cloud manages core infrastructure', redeploy 'via Lovable interface', DNS 'Lovable Cloud dashboard'. Produção real é Supabase jvfhclubfpxrtrrazrgr + Vercel (AGENTS.md).
- **Falta (2026-11-29)**: Reescrever os 4 runbooks para a infra real: restore pelo painel Supabase jvfhclubfpxrtrrazrgr, status Supabase+Vercel, health via MCP/RPCs get_wal_health/get_transaction_health, redeploy de edges via deploy-functions.yml, DNS/front pelo projeto Vercel loggi-flow-v2.
- **Resolução (2026-12-02)**: os 4 runbooks passaram a descrever a infra real (Supabase Cloud
  `jvfhclubfpxrtrrazrgr` + Vercel `loggi-flow-v2`, team `juca1`) em vez de "Lovable Cloud" e
  "Cloudflare", que não existem neste sistema:
  - `RUNBOOK_BACKUP.md`: restore pelo painel do Supabase → Database → Backups; suporte é Supabase e
    Vercel; e registra que o repo nasceu no Lovable mas a infra não é mais dele.
  - `INCIDENT_PLAYBOOK.md`: status pelo painel do Supabase e do Vercel (sem Cloudflare na frente).
  - `RUNBOOK_DB_PERFORMANCE.md`: diagnóstico pelo MCP do projeto ou pelo painel, com as RPCs reais
    (`get_wal_health`, `get_transaction_health`, `get_query_regressions_fast`) e a tela
    `/admin/db-health`.
  - `DISASTER_RECOVERY.md`: Supabase + Vercel; redeploy de edge function pelo `deploy-functions.yml`
    (nunca `supabase functions deploy` à mão); DNS/front pelo Vercel.
