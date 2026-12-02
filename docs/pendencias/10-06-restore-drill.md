# 10.6 — Teste de restore semestral, DR drill, chaos test

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**:
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO no documento (2026-12-02); rodar o drill = decisão do dono
- **Evidência (2026-11-29)**: RUNBOOK_BACKUP.md:37-40 ('Teste de Integridade Semestral', Janeiro/Julho, restaurar em projeto paralelo) lido integralmente, inalterado. Único script relacionado é scripts/ops/backup_origem.sh: faz pg_dump diário da ORIGEM Lovable (hgicfqjayrjurivtygqf), não de produção, e só até o descomissionamento (comentário linha 2); sem passo de restore. `grep -rniE 'restore.?drill|chaos|dr.?drill' .github/workflows scripts/` = 0 ocorrências. Chaos test/DR drill seguem só como recomendação não executada em docs/AUDITORIA_BACKEND_SENIOR_2026.md:211-212 (itens 12-13, Sprint D). Não há staging (AGENTS.md).
- **Falta (2026-11-29)**: Script/workflow de restore drill de produção (jvfhclubfpxrtrrazrgr) com checagem de integridade registrada, ou corrigir RUNBOOK_BACKUP.md:37 para não prometer rotina inexistente — decisão do dono sobre custo/segredo de leitura de produção.
- **Resolução (2026-12-02)**: `docs/RUNBOOK_BACKUP.md` prometia "Teste de Integridade Semestral" em
  janeiro e julho como se fosse rotina. Não existe: nenhum script, workflow ou registro de execução. A
  seção passou a abrir com o aviso de que **não existe hoje** e que o procedimento listado é
  **proposta**, cuja execução depende do dono (criar projeto paralelo tem custo e ler produção exige
  segredo). `docs/DISASTER_RECOVERY.md` passou a dizer que o RPO de 24 h é premissa do backup
  automático do Supabase e **nunca foi medido**.
