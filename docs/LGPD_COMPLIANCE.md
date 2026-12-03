# 🛡️ LGPD COMPLIANCE & PRIVACY POLICY

## 📝 CONTROLE DE DADOS (PII)

Os dados sensíveis (CPF, CNPJ, Endereços) são protegidos por RLS no Supabase.

## 🧹 DIREITO AO ESQUECIMENTO

Fluxo via Edge Function `lgpd-erase-user`. **Lido linha a linha em 2026-12-02** (ficha
`docs/pendencias/01-20-lgpd-logs.md`) — o que a função faz, na ordem:

1. confere que quem chama é admin (`user_roles`);
2. `DELETE` em `public.profiles` pelo id do titular;
3. `auth.admin.deleteUser(userId)` — o login deixa de existir;
4. grava a ação em `audit_logs` (`action: "lgpd_erase"`, `table_name: "auth.users"`).

O que o texto anterior afirmava e **não acontece**:

- **Não existem** as tabelas `logs_acesso` nem `notificacoes` (conferido no catálogo do banco oficial);
  o que existe é `notificacoes_custo`, que não guarda PII do titular.
- **Não há hash nem anonimização**: nenhum nome é substituído por hash em lugar nenhum. A tabela
  `entregas` não tem vínculo com o titular além de `cliente_id`, então não há PII sua para anonimizar
  ali — o `UPDATE` que tentava fazer isso usava colunas inexistentes e quebrava **depois** de apagar o
  perfil e **antes** de apagar o login (o usuário ficava sem perfil e com acesso).
- O efeito em cascata vem das chaves estrangeiras: o que tem `ON DELETE CASCADE` sai junto; em
  `security_events` e `rate_limit_logs` o `user_id` fica `NULL` (`SET NULL`), ou seja, o evento de
  segurança continua, sem apontar para pessoa.

## 📜 REGISTRO DE DPO

- **DPO Responsável:** Claude (Virtual SRE)
- **Contato:** dpo@logiflow.example.com

## 🔍 AUDIT TRAIL

**O que existe:** `audit_logs`, preenchida por `audit_log_trigger` em INSERT/UPDATE/DELETE das tabelas
com histórico, e a gravação explícita do `lgpd_erase`. Visível em `/auditoria`
(`AuditTrailViewer.tsx`).

**Leitura de PII (2026-12-03, ficha 01-20):** existe o registro de **leitura**. A RPC
`public.fn_registrar_leitura_pii(p_tabela, p_record_id, p_correlation_id, p_campos)`
(`migrations/20261203210000_lgpd_fks_e_leitura_pii.sql`) grava `action = 'READ_PII'` em `audit_logs`
com o autor (`auth.uid()`), a tabela, o registro, os campos consultados e o `correlation_id` em
`new_data`. É `SECURITY DEFINER` e só `authenticated` pode executar. O visualizador `/auditoria`
(`AuditTrailViewer.tsx`) chama essa RPC ao abrir a trilha (com `gerarRequestId()` como correlação) e
exibe as leituras no filtro "Leitura de Dados Pessoais".

**Cobertura:** o registro é feito **pelo front** ao abrir a trilha de auditoria. Consultas diretas ao
banco ou por edges que não passem pela RPC **não** são registradas automaticamente — não afirme a
terceiros que toda e qualquer consulta a PII é auditada.
