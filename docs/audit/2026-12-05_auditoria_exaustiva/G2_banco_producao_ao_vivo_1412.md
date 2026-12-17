## Banco de produção reconferido ao vivo em 2026-12-14 (~00:10 UTC)

Mesma fonte do anexo G (MCP `SUPABASE - LOGGI FLOW V2 - MCP`, só SELECT). Desde 12-05 o banco passou de 296 para **348 migrations** e de 126 para **152 tabelas** em `public`.

| Item de 12-05 | Situação em 12-14 | Evidência ao vivo |
|---|---|---|
| Operação real | **Continua zero**: 0 entregas, 0 coletas, 0 clientes; 7 usuários; 0 fatores MFA | contagens |
| S1 credenciais das transportadoras | **NÃO RESOLVIDO**: policy SELECT `true` para `authenticated`; GRANT de SELECT/INSERT/UPDATE na coluna `credentials` para `authenticated` | `pg_policies`, `column_privileges` |
| S4 XP livre | **MELHOROU (parcial)**: `add_user_xp` agora recusa creditar **outro** usuário, mas ainda aceita qualquer valor para **si mesmo** (sem teto, EXECUTE para `authenticated`) | corpo de `add_user_xp` |
| S5 `profiles` sem WITH CHECK | **NÃO RESOLVIDO** | policy "Users can update their own profile" |
| S6 logística reversa | **NÃO RESOLVIDO** (`auth.uid() IS NOT NULL`) | policy UPDATE |
| S8 2FA no servidor | **NÃO RESOLVIDO**: 0 policies usam `exigir_aal2`; 0 fatores | `pg_policies` |
| S9 bucket `ocorrencias-fotos` | **RESOLVIDO**: só o dono do arquivo ou admin apaga | policy DELETE em `storage.objects` |
| #15 operador não muda status | **NÃO RESOLVIDO**: UPDATE de `entregas` só admin; `app_role` = admin, user | policies, enum |
| DB-NEW-01 previsão de atraso 401 | **Corrigido o 401**: job 99 trocado pelo 113 (`predict-delays-scheduled`, com segredo interno). Sem entregas, `ai_delay_predictions` segue com 0 linhas | `cron.job`, `net._http_response` |
| DB-NEW-03 zonas de risco | Continua 0 linhas (sem entregas para avaliar; respostas 200 com `pontos_avaliados: 0`) | `risk_zones`, respostas do cron |
| Cutover Lovable (jobs 44/45) | **NÃO RESOLVIDO**: seguem ativos e falhando "Couldn't resolve host name" (8 vezes em 24 h); schema `audit_tmp` existe | `cron.job`, `net._http_response` |
| Vault com chave alheia | **NÃO RESOLVIDO**: `service_role_key` e `src_service_key` seguem no vault | `vault.secrets` (só nomes) |
| Retenção dupla (46 × 106) | **NÃO RESOLVIDO** | `cron.job` |

### Novo achado em 12-14

| ID | Problema | Evidência | Efeito |
|---|---|---|---|
| DB-NEW-09 | **O rastreio automático da Rodonaves, criado depois da auditoria, recusa toda chamada.** Os jobs 116, 117 e 118 (`rte-sync-tracking-*`) chamam `rodonaves-api` **sem** cabeçalho `Authorization` nem segredo interno; a resposta é 401 `UNAUTHORIZED_NO_AUTH_HEADER` a cada rodada (6 em 24 h, de hora em hora no fim de semana) | `cron.job` (has_auth = false nos 3), `net._http_response` às :00 | O status das entregas RTE não é atualizado sozinho, embora o cron exista |
