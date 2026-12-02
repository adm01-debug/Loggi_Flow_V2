# 📑 Runbook: Backup & Disaster Recovery - LogiFlow

> **Versão:** 1.0
> **Status:** Ativo
> **Responsabilidade:** DevOps / SRE

## 1. Estratégia de Backup

O LogiFlow roda no **Supabase Cloud, projeto `jvfhclubfpxrtrrazrgr`** (`supabase/config.toml:1`), com o front no **Vercel `loggi-flow-v2`** (team `juca1`). O Supabase faz backup automático diário no plano do projeto. O repo nasceu no Lovable e ainda carrega `lovable-tagger` no build, mas **a infraestrutura não é mais do Lovable**: não existe "Lovable Cloud" para acionar. Revisado em 2026-12-02 (ficha `docs/pendencias/10-05-runbooks-infra.md`).

### 1.1 Backups Automatizados

- **Frequência:** Diária (凌晨 - Madrugada).
- **Retenção:** 30 dias (Plano Pro).
- **Tipo:** Point-in-Time Recovery (PITR) disponível para restauração até o segundo exato.

### 1.2 Backups Manuais (Snapshots)

Antes de migrações críticas, realizar exportação manual:

```bash
# Exemplo via CLI (Sessão Administrativa)
supabase db dump -f backup_$(date +%Y%m%d).sql
```

## 2. Protocolo de Restauração (Restore)

### 2.1 Cenário: Corrupção de Dados Pequena

Se apenas algumas linhas foram afetadas:

1. Identificar o `record_id` na tabela `public.audit_logs`.
2. Reverter manualmente via `UPDATE` usando os dados do campo `old_record`.

### 2.2 Cenário: Falha Total do Banco

1. Acessar o painel do Supabase do projeto `jvfhclubfpxrtrrazrgr` → **Database → Backups** (restauração point-in-time/diária é feita por ali; não há automação de restore no repo).
2. Selecionar "Restore from Backup".
3. Escolher o snapshot mais recente (ou o ponto no tempo anterior ao incidente).
4. Validar integridade após o reinício:
   - Rodar `SELECT count(*) FROM public.entregas;`
   - Verificar logs de autenticação.

## 3. Teste de Integridade Semestral

> **NÃO EXISTE HOJE** (medido em 2026-12-02, ficha `docs/pendencias/10-06-restore-drill.md`): não há
> script, workflow nem registro de nenhum teste de restauração. O procedimento abaixo é a **proposta**,
> e executá-la depende de decisão do dono — envolve criar projeto paralelo (custo) e ler dado de
> produção (segredo de leitura).

Proposta: todo mês de Janeiro e Julho, a equipe deve:

1. Criar um projeto de teste paralelo.
2. Restaurar o backup de produção nesse ambiente.
3. Executar a suíte de testes `npm run test` para garantir que o esquema e os dados estão funcionais.

## 4. Contatos de Emergência

- Suporte: **Supabase** (painel do projeto → Support) e **Vercel** (dashboard do time `juca1`). Não há suporte Lovable para a infraestrutura.
- DBA de Plantão: (Ver escala no Bitrix24).
