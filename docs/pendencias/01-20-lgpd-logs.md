# 1.20 — LGPD erase completo + audit de PII

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: logs_acesso e notificacoes apagados no erase; hash; audit com Correlation ID.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: PARCIAL — doc de LGPD passou a descrever o que a função faz (2026-12-02); registro de leitura de PII segue com o dono
- **Evidência (2026-11-29)**: Resolvido no código, pelos PRs #208 (1716939) e #371 (ff8cc50): supabase/functions/lgpd-erase-user/index.ts:65-68 apaga profiles, :82-83 chama auth.admin.deleteUser e :101-114 grava em audit_logs com o schema real. Em docs/contexto/supabase/tables/public/notifications.md:38, notifications_user_id_fkey é `ON DELETE CASCADE`. Também saem por cascata user_sessions, push_subscriptions, user_roles, webauthn_*, comments, password_reset_requests e user_levels/achievements. Continua aberto: docs/LGPD_COMPLIANCE.md não tem commit desde a auditoria. A :9 cita logs_acesso e notificacoes, tabelas que não existem no snapshot (existe notifications; notificacoes_custo é outra coisa). A :10 promete anonimizar por hash, mas a função não anonimiza nada (comentário :93-100). A :17 promete Correlation ID em toda consulta a PII, mas audit_logs.md tem 0 ocorrências de 'correlation'. Achado extra no snapshot: várias FKs para auth.users estão sem ação (NO ACTION), entre elas error_events, telemetry_logs, delivery_receipt_audit, freight_decisions, scheduled_reports e kanban_history. Se o titular tiver linhas nessas tabelas, o deleteUser da :82 falha depois que o profile já foi apagado na :65, e o login continua vivo. NÃO VERIFICADO em produção: não consultei se existem linhas desses usuários.
- **Falta (2026-11-29)**: 1. Corrigir docs/LGPD_COMPLIANCE.md:9-10 para o que a função faz: apaga profiles e auth.users, as tabelas com CASCADE saem junto, security_events e rate_limit_logs ficam com SET NULL, não há hash e entregas não guarda PII do titular. 2. Na :17, escolher entre implementar o registro de leitura de PII com correlation id (coluna nova em audit_logs mais gravação nas edges e RPCs; migration, decisão do dono) ou retirar a promessa. 3. Tratar as FKs sem ação (error_events, telemetry_logs, freight_decisions, scheduled_reports, kanban_history, delivery_receipt_audit etc.): definir SET NULL ou CASCADE, ou limpar essas linhas antes do deleteUser, ou apagar auth antes de profiles. É DDL ou decisão de retenção do dono.

## Execução (2026-12-02) — item 1 RESOLVIDO

`docs/LGPD_COMPLIANCE.md` foi reescrito nas duas seções erradas, depois de ler
`supabase/functions/lgpd-erase-user/index.ts` linha a linha:

- **Direito ao esquecimento**: o texto dizia que a função apaga `profiles`, `logs_acesso` e
  `notificacoes` e **anonimiza por hash** os dados de faturamento. `logs_acesso` e `notificacoes` não
  existem no banco, e não há hash em lugar nenhum. O que a função faz: confere admin, apaga
  `public.profiles`, apaga o usuário de `auth.users` e grava `audit_logs`. O efeito em cascata vem das
  FKs (`CASCADE`), e `security_events`/`rate_limit_logs` ficam com `user_id` nulo (`SET NULL`).
- **Audit trail**: dizia que "toda consulta a dados PII é registrada com Correlation ID". Nenhuma
  **leitura** é registrada e não há coluna de correlação. A seção agora separa o que existe
  (`audit_log_trigger` em INSERT/UPDATE/DELETE, visível em `/auditoria`) do que não existe, com um aviso
  explícito para não afirmar isso a terceiros.

**Falta (do dono)**: item 2 — registrar leitura de PII com correlation id exige coluna nova em
`audit_logs` e gravação nas edges e RPCs: migration em produção.
