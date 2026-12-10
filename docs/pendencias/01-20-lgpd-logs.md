# 1.20 — LGPD erase completo + audit de PII

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: logs_acesso e notificacoes apagados no erase; hash; audit com Correlation ID.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (2026-12-03) — erase documentado (2026-12-02); FKs de `auth.users` corrigidas e registro de leitura de PII com correlation id em produção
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

## Execução (2026-12-03) — itens 2 e 3 RESOLVIDOS em produção

Migration `supabase/migrations/20261203210000_lgpd_fks_e_leitura_pii.sql` (rollback em
`supabase/rollbacks/20261203210000_rollback_lgpd_fks_e_leitura_pii.sql`), **aplicada** (HTTP 201) e
registrada em `schema_migrations`.

**Item 3 — FKs para `auth.users` sem ação.** Medido em produção: 16 FKs `NO ACTION` com linhas
(`telemetry_logs` 1805, `business_rules_config` 25, `conciliacoes` 8, `business_rules` 7,
`error_events` 1, `logistica_reversa` 1, `geo_access_rules` 1, `geo_blocking_rules` 1). Regra aplicada:

- Autoria (`created_by`, `updated_by`, `action_by`, `proposed_by`, `applied_by`, `conciliado_por`) → `SET NULL`.
- Log técnico (`telemetry_logs`, `error_events`) → `SET NULL` (o registro do sistema continua, sem dono).
- `user_id` com dado do titular (`delivery_receipt_audit`, `freight_decisions`, `scheduled_reports`) → `CASCADE`.

Efeito: o `deleteUser` de `lgpd-erase-user/index.ts:82` deixa de travar o apagamento e o login não fica
vivo depois que o profile sai.

**Item 2 — registro de leitura de PII com correlation id.** RPC
`public.fn_registrar_leitura_pii(p_tabela text, p_record_id uuid, p_correlation_id text default null,
p_campos text[] default null)` `SECURITY DEFINER` + `SET search_path`, grava `action='READ_PII'` em
`audit_logs` com `auth.uid()`, e o `correlation_id`/`campos` em `new_data`. `REVOKE` de `anon`/`PUBLIC`,
`GRANT` a `authenticated`. Front: `AuditTrailViewer.tsx` chama a RPC ao abrir a trilha
(`gerarRequestId()` como correlação) e o filtro "Leitura de Dados Pessoais" (`READ_PII`) em
`useAuditLogs.tsx`.

**Verificação em produção (sessão autenticada, transação revertida):**

- RPC como `authenticated` → gravou `action=READ_PII`, `table_name=profiles`, autor preenchido,
  `new_data = {"campos":["email","full_name"],"correlation_id":"corr-teste-abc"}`.
- Titular sintético (auth.users + telemetry_logs + profiles) apagado → `user_depois=0`,
  `tel_com_dono=0`, `prof_depois=0`: nenhuma FK bloqueia e nenhuma linha do titular sobra.

**Erros durante a execução (corrigidos):** o `DO` comparava `conrelid::regclass::text` com
`'public.telemetry_logs'`, mas o cast devolve o nome sem schema (`telemetry_logs`) — `telemetry_logs` e
`error_events` ficaram `CASCADE`; reconciliação aplicada em produção e os dois arquivos corrigidos. A RPC
usava `p.nome`, mas `profiles` tem `full_name` — função recriada em produção e arquivo corrigido.
`src/integrations/supabase/types.ts` recebeu a assinatura de `fn_registrar_leitura_pii`.

`docs/LGPD_COMPLIANCE.md` atualizado com o que existe (RPC + tela) e a cobertura real (registro pelo
front; consultas fora da RPC não são auditadas). Gate: `tsc` limpo, `lint:budget` verde, 71 arquivos /
627 testes passando.

## Execução (2026-12-10) — achado da auditoria 2026-12-05, ficha 01-20: doc regrediu

A seção "AUDIT TRAIL" de `docs/LGPD_COMPLIANCE.md` voltou a dizer "registro de leitura não existe" —
provavelmente sobrescrita por uma revisão posterior da seção de `lgpd-erase-user` que não preservou a
atualização desta ficha. Confirmado na produção (`SUPABASE - LOGGI FLOW V2 - MCP`, leitura): a RPC
`fn_registrar_leitura_pii` existe e funciona (`information_schema.routines`); `audit_logs` não tem
coluna `correlation_id` própria (correlation id vai dentro de `new_data`, como a RPC já fazia desde o
início — isso nunca foi um bug, só a frase do doc estava desatualizada). Único chamador real:
`grep -rl fn_registrar_leitura_pii src/` → só `AuditTrailViewer.tsx`.

- **Fix**: `docs/LGPD_COMPLIANCE.md` corrigido para descrever o estado real (RPC existe, cobertura é
  só a tela da trilha), mantendo o aviso de não afirmar cobertura total.
- **Ainda em aberto, decisão do dono**: estender a chamada da RPC para as telas que mostram PII de
  cliente/motorista/colaborador — qual telas e como (hook único vs. por tela) é decisão de arquitetura,
  não cabe nesta correção de doc.
- **Status**: RESOLVIDO (2026-12-10) para o texto; cobertura ampliada segue decisão do dono.
