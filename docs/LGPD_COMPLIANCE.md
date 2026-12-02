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

**O que não existe (revisado em 2026-12-02, ficha 01-20):** registro de **leitura** de PII e
_correlation id_. Nenhuma consulta de leitura é registrada, e `audit_logs` não tem coluna de
correlação. Implementar isso é migration (coluna nova) mais gravação nas edges e RPCs — DDL em
produção, decisão do dono. Até então, **não afirme a terceiros que toda consulta a PII é auditada.**
