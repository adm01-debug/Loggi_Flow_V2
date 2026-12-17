## Banco de produção conferido ao vivo (2026-12-05, ~12:05 UTC)

Fonte: MCP `SUPABASE - LOGGI FLOW V2 - MCP` (service_role, só SELECT). Identidade: cron jobs chamam `project_url` do vault; 296 migrations no histórico = 296 arquivos em `supabase/migrations/`; 126 tabelas em `public`.

### Inventário

| Camada | Medido | Observação |
|---|---|---|
| Histórico de migrations | 296 no banco = 296 no repo, nomes iguais | Resolve a divergência do relatório de hoje (20261203170000, 20261203190000, 20261205000000 agora estão no histórico). O campo `version` guarda "timestamp_nome" (fora do padrão da CLI, que guarda só o timestamp). Há 2 pares duplicados por nome: saved_filters e entity_versions (20241231 e 20251221). |
| Tabelas | 126 em `public`, 126 com RLS, 306 policies, 0 tabela com RLS sem policy, 0 sem chave primária, 0 FK sem índice | OK |
| Tabelas que o código usa | 96 nomes em `.from()` no código: todos existem | OK |
| RPCs que o código usa | 31: todas existem | OK |
| Tabelas sem nenhuma referência no código | `db_health_score_history`, `index_proposals`, `user_ranks`, `organizations` | Candidatas a remoção ou a ganhar tela |
| Views | 4 (`v_prediction_accuracy*`), todas `security_invoker` | OK |
| Enums | `entrega_status` (10), `coleta_status` (7), `app_role` (admin, user), `frete_interno_status`, `coleta_tipo`, `frete_tipo`, `notification_type` | **Não existe status "cancelada"** para entrega nem coleta (RN-ESTADO-02). **Só 2 papéis** (admin e user): os papéis de domínio (operador, motorista, gestor) não existem no banco. |
| Extensões | plpgsql, pg_stat_statements, uuid-ossp, pgcrypto, supabase_vault, pg_trgm, pg_cron, pg_net | Não há PostGIS (o modelo geográfico do plano Google Maps exigiria) |
| Funções SECURITY DEFINER em `public` | 112, todas com `search_path` fixo | 2 executáveis por anônimo: `get_public_tracking` (rastreio público, esperado) e `registrar_crash_ui` (esperado) |
| Realtime | publica `entregas`, `notifications`, `cotacoes_multicanal`, `nexus_tactical_logs`, `risk_zones` | **`coletas` não está no realtime** (09-04, INV-COLETAS "tempo real" é falso) |
| Triggers de auditoria | 57 tabelas | Confirma MELH-7.3 (doc diz "todas") |
| Buckets | avatars, documents, ocorrencias-fotos (todos privados) | `ocorrencias-fotos`: qualquer usuário logado lê, troca e **apaga** qualquer foto (1128-27/31/66 confirmado) |
| Crons | 35 ativos | ver abaixo |
| Vault | anon_key, internal_fn_secret, project_url, service_role_key, **src_service_key** | `src_service_key` é a chave do banco antigo (Lovable), ainda guardada |

### Dados em produção (contagem exata)

| Tabela | Linhas |
|---|---|
| entregas | **0** (68 já inseridas e apagadas) |
| coletas | **0** (77 inseridas e apagadas) |
| clientes | **0** (101 inseridas e apagadas) |
| fornecedores | **0** (90 inseridas e apagadas) |
| cotacoes_frete | 0 |
| ocorrencias | 0 |
| fretes_internos, logistica_reversa(1), kanban_history, rastreamento_historico, sla_alerts, performance_metrics, ai_delay_predictions, risk_zones, freight_webhooks, freight_decisions, push_subscriptions, webauthn_credentials, user_achievements | 0 (logistica_reversa tem 1) |
| auth.users | 7 (papéis: 3 admin, 6 user em user_roles) |
| auth.mfa_factors | **0** (ninguém tem 2FA cadastrado) |

**Efeito:** o sistema em produção não tem nenhuma operação real. Todo indicador de painel, ranking, previsão e mapa está vazio ou mostra número inventado pelo front.

### Confirmado ao vivo (itens do relatório de hoje)

| ID do relatório | Situação ao vivo | Evidência |
|---|---|---|
| #1 XP livre | **CONFIRMADO** | `add_user_xp` não usa `auth.uid()`; EXECUTE para `authenticated`; policy INSERT `user_levels` = `auth.uid() IS NOT NULL` |
| #3 Logística reversa | **CONFIRMADO** | policy UPDATE "Apenas admins podem atualizar solicitações" com USING `auth.uid() IS NOT NULL` (o nome mente) |
| #15 Operador não muda status | **CONFIRMADO** | UPDATE em `entregas`, `coletas`, `fretes_internos`, `ocorrencias`, `cotacoes_frete` só para `admin`; existem 6 usuários "user" |
| #23 OTIF soma excluídas | **CONFIRMADO** | `get_dashboard_metrics` não filtra `deleted_at` |
| #25 Rollback inflado | **CORRIGIDO no banco** | `get_transaction_health` agora usa `stats_reset` |
| #34 Alerta de custo | **CONFIRMADO** | UPDATE em `alertas_custo` só admin |
| #36 XP do frete interno | **CONFIRMADO** | `notify_frete_interno_concluido` não chama `add_user_xp` nem `user_levels` |
| #39 Ranking por período | **CONFIRMADO** | `get_leaderboard` não usa `period_filter` |
| #79 freight_webhooks | **CONFIRMADO** | nenhuma função lê `freight_webhooks`; 0 linhas |
| 09-03 sla_alerts sem produtor | **CONFIRMADO** | nenhuma função insere em `sla_alerts` |
| 1128-29 credenciais de transportadora | **CONFIRMADO, grave** | `transportadoras` SELECT `true` para `authenticated`, coluna `credentials` legível; **5 de 5 transportadoras com credencial preenchida** |
| VAL-12-02-A versão dupla | **CONFIRMADO** | `entregas` tem `tr_entregas_optimistic_locking` e `tr_increment_entregas_version`, e as duas funções somam +1 |
| RN-TENANT-01 multiempresa | **CONFIRMADO** | `organizations` tem 0 linhas, SELECT `true`; `fretes_internos` tem 2 policies por organização somadas a policies permissivas |
| 07-01 2FA no servidor | **PARCIAL** | `exigir_aal2` existe agora (migration aplicada), mas **nenhuma policy nem função a usa**; 0 fatores MFA cadastrados |
| Cutover Lovable (seção 2) | **CONFIRMADO e quebrado** | crons 44/45 (`audit_tmp.delta_pull/load`) seguem a cada 6 h; às 12:00 de hoje 8 chamadas deram "Couldn't resolve host name" (o banco de origem não responde); 7 tabelas de `audit_tmp` sem RLS; 5 funções de `audit_tmp` com EXECUTE para anon (mitigado: anon não tem USAGE no schema) |
| 1128-07/26 logs forjáveis | **CONFIRMADO** | INSERT com só `auth.uid() IS NOT NULL` em `audit_logs` (todas as partições), `security_events`, `notifications` ("Strict insert notifications" deixa criar notificação para qualquer usuário), `telemetry_logs`, `rate_limit_logs`, `rule_execution_logs`, `user_achievements`, `webhook_deliveries`, `rastreamento_*`; UPDATE livre em `rastreamento_alertas` |
| 10-04 alerta de rollback | **FUNCIONA ao vivo** desde ~11:23 UTC de hoje (11 falhas "forbidden" nas 24 h anteriores) | `cron.job_run_details` |
| 28 retenção dupla de rate_limit_logs | **CONFIRMADO** | jobs 46 (90 dias) e 106 (7 dias) no mesmo horário 03:40 |

### Novos achados (não estão no relatório de hoje)

| ID | Problema | Evidência | Efeito no negócio |
|---|---|---|---|
| DB-NEW-01 | **A previsão de atrasos nunca roda.** O cron de 30 em 30 min recebe 401 "Conflicting API keys" toda vez | job 99 manda `apikey = anon_key` e `Authorization = service_role_key`; `net._http_response` mostra 401 em todas as rodadas :00/:30 das últimas 24 h; `ai_delay_predictions` = 0 linhas, nunca gravou | O módulo de "IA prevê atraso" está desligado na prática. Causa raiz no repo: `20260902120000_hardening_pos_auditoria.sql:93-102` diz que a `service_role_key` do vault é de **outro projeto** e que os crons deviam usar o anon JWT; o job 99 ao vivo continua com a service_role (banco divergiu da migration) |
| DB-NEW-02 | Uma das funções chamadas por cron devolve 500 "INTERNAL_ERROR [object Object]" de forma intermitente (06:37 e 10:37) | `net._http_response`; horário :37 bate com `risk-zones-sync` (7,37) ou `scheduled-reports` (7-57/10) | Falha silenciosa; a mensagem nem diz o erro |
| DB-NEW-03 | `risk_zones` nunca recebeu linha, apesar do cron a cada 30 min | `max(created_at)` = nenhum | Mapa de zonas de risco sempre vazio |
| DB-NEW-04 | Cadastro de transportadoras afirma que Total Express e Correios têm API e estão homologadas | `transportadoras`: as 5 com `api_disponivel=true` e `homologada=true` | O sistema oferece integrações que não existem (RTE-143 e BRP-145 dizem que dependem de contrato) |
| DB-NEW-05 | Ninguém tem 2FA | `auth.mfa_factors` = 0 | A tela de 2FA existe, mas nenhum admin a usa |
| DB-NEW-06 | Papéis de domínio inexistentes | enum `app_role` só tem admin e user | Não dá para separar operador, motorista e gestor; hoje "user" não consegue trabalhar (ver #15) |
| DB-NEW-08 | O vault guarda em `service_role_key` uma chave de outro projeto (segundo a própria migration) | `20260902120000_hardening_pos_auditoria.sql:93` | Segredo alheio guardado no banco; qualquer rotina que use essa entrada falha |
| DB-NEW-07 | Histórico de migrations fora do padrão | `version` = "20261205000000_exigir_aal2_helper" | `supabase db push`/`migration list` da CLI não reconhecem o histórico; risco ao recriar o banco |

### Não verificado (sem acesso nesta sessão)

- Lista de edge functions publicadas e seus secrets: a Management API do Supabase recusou o token desta sessão ("Invalid access token") e o MCP oficial não tem permissão no projeto.
- Vercel: o MCP não tem acesso ao time `juca1` (403/404). Deploy atual, variáveis de ambiente e cabeçalhos de segurança não conferidos.
- Site de produção: o proxy desta sessão bloqueia `loggi-flow-v2.vercel.app`. Nenhum teste em navegador.
- Configuração de Auth (provedores, MFA obrigatório, expiração de sessão): sem API.

### Conferência de itens do agente D (edge functions)

- notify-client-status (provável 401): **sem tráfego para confirmar**. `net._http_response` das últimas ~6 h não traz nenhuma chamada dessa função, porque `entregas` tem 0 linhas e o trigger nunca disparou. Fica como ERRADO pela leitura do código e NÃO VERIFICADO ao vivo.
- Monitor de integrações (cron): responde `online 7, offline 1, total 8` a cada rodada, ou seja, uma integração aparece fora do ar de forma permanente.
- Job 110 `nexus-auto-healing-daily` (05:22) **está ativo em produção**: confirma o achado B (a auto-cura grava `data_entrega_efetiva = updated_at`). Hoje o efeito é nulo porque `entregas` tem 0 linhas; ele passa a valer assim que a operação começar.
- Jobs 108 (alerta de rollback) e 109 (`performance-metrics-weekly`) **existem e rodam no banco**, mas no repo só aparecem comentados ou numa migration que não existe. O banco tem cron fora do controle de versão.
- `schema_migrations`: 0 de 296 versões terminam em ".sql" hoje. O risco do `aplicar-migration.yml` (que grava com ".sql") é de regressão na próxima aplicação, não um defeito atual.
- Worker Cloudflare `braspress-mcp` **existe** (criado em 2026-04-13, modificado em 2026-05-18). Bindings: KV e 3 secrets (`BRASPRESS_PORTAL_LOGIN`, `BRASPRESS_PORTAL_SENHA`, `BRASPRESS_TOKEN_PROD`). **Nenhum secret de autenticação de entrada** entre os bindings, o que é compatível com "rota /mcp sem senha". Uma chamada real não foi possível (o proxy desta sessão bloqueia workers.dev): NÃO VERIFICADO por request.

### Conferência dos itens dos agentes A, B, C, E3 e F (ao vivo, ~12:30 UTC)

| Item | Resultado ao vivo |
|---|---|
| #24 troca de papel (`onConflict: user_id`) | **CONFIRMADO**: `user_roles` só tem `UNIQUE (user_id, role)` e PK em `id`. O upsert por `user_id` falha |
| #22 log tático não grava | **CONFIRMADO**: `nexus_tactical_logs` não tem colunas `module` nem `level` |
| Partilha segura `?id=` | **CONFIRMADO no banco**: `get_public_tracking(p_code)` busca por `codigo_rastreamento`, `nf_remessa` ou `numero_entrega`, nunca por id |
| `purchase_reward` e `update_user_streak` | Existem no banco (2 assinaturas cada), mas faltam nos tipos gerados do front |
| Braspress | **Não existe linha** em `transportadoras` (só no `seed.sql`); nenhuma tabela multi-transportadora além de `carrier_rankings` |
| Autocadastro e Google | **CONFIRMADO**: `auth.identities` tem 6 por e-mail e 1 `google` |
| `profiles` UPDATE | "Users can update their own profile" com USING `auth.uid() = id` e **sem WITH CHECK nem restrição de coluna**: o usuário pode alterar o próprio `organization_id` |
| `login_attempts` | INSERT para qualquer usuário logado; quem ainda não fez login (o caso real) não grava |
| `error_events.user_id` | Aceita nulo |
| `business_rules` | 7 regras cadastradas |
