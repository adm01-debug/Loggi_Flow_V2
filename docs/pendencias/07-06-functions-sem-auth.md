# 7.6 — Functions sem auth no código

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: Gateway aceita anon key.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: scheduled-reports/index.ts:6,27 e new-device-alert/index.ts:5,28 importam e chamam requireUser — resolvidas (PR #290, 5bfd696). Nas 8 restantes, grep por auth/Bearer/header não encontra nenhuma verificação de identidade antes de agir: external-db-bridge/index.ts:158-159 lê o header 'authorization' só OPCIONALMENTE (if(authHeader)); check-rate-limit/index.ts não tem nenhuma checagem; smart-carrier-selection/index.ts:20,26 também condicional (if(authHeader)); db-health-weekly-report/index.ts sem nenhuma; bitrix24-integration/index.ts e whatsapp-notification/index.ts sem nenhuma; accuracy-weekly-digest/index.ts: o modo preview (handlePreview, :34-62) exige Bearer válido, mas o fluxo padrão de disparo em massa (serve() a partir da linha ~113, sem preview===true) não checa Authorization nenhuma antes de iterar destinatários e enviar; execute-protocol/index.ts:20-37 exige só Authorization + usuário válido (supabase.auth.getUser), sem checar role/admin — grep 'role|admin|operador' no arquivo não retorna nada, e a RPC execute_nexus_protocol (snapshot docs/contexto/supabase/functions/public/execute_nexus_protocol__4529f843a78b8e14.sql) é SECURITY DEFINER sem checagem de papel. Nenhuma dessas 8 está em supabase/config.toml (grep por verify_jwt não bate com nenhum dos 8 nomes), então vale o default da plataforma (aceita anon key). git log 99ca866..HEAD nesses 8 arquivos mostra só PRs #540,#539,#537,#384,#382,#381,#377,#372,#367,#285,#291,#282,#274,#271,#211 — todos sobre CORS, mensagem de erro genérica, config de segredo ou webhook_url, nenhum sobre auth.
- **Falta (2026-11-29)**: Exigir requireUser (tirar o 'if(authHeader)' opcional) em external-db-bridge e smart-carrier-selection; exigir x-internal-secret/service_role ou requireUser em check-rate-limit, db-health-weekly-report e no envio em massa de accuracy-weekly-digest; requireUser+requireRole em bitrix24-integration e whatsapp-notification; requireRole (admin/operador) em execute-protocol. Checar antes quem chama cada uma (cron/front/outra edge) pra não quebrar.
- **Parcial (2026-12-02)**: duas funções **fora** da lista desta ficha estavam sem nenhuma checagem de
  identidade e foram fechadas: `db-health-snapshot` e `db-regression-monitor` passaram a exigir
  `x-internal-secret` (fail-closed, `requireInternalSecret`) ou `Bearer` de `service_role` — o que os
  crons 90 e 89 já enviam. Nenhuma das duas está em `supabase/config.toml`, então o `verify_jwt` da
  plataforma aceitava a anon key (pública) e qualquer um podia disparar a persistência de snapshot e a
  emissão de `notifications`/`nexus_tactical_logs`. Cobertas por teste
  (`index_test.ts` de cada uma, incluindo o caso de segredo errado e de `INTERNAL_FN_SECRET` ausente).
- **Falta (continua)**: as 8 da lista original (external-db-bridge, smart-carrier-selection,
  check-rate-limit, db-health-weekly-report, accuracy-weekly-digest no envio em massa,
  bitrix24-integration, whatsapp-notification, execute-protocol).
- **Resolução (2026-12-02)** — as 8 restantes fechadas, cada uma conforme quem a chama de verdade
  (mapa levantado por `grep` de `functions.invoke` em `src/`, de chamada edge→edge via
  `_shared/invokeFunction.ts` e dos jobs em `origin/contexto:docs/contexto/supabase/cron.md`):

  | Função                    | Chamador real                                                                         | Checagem aplicada                                                                                                             |
  | ------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
  | `external-db-bridge`      | front `useExternalDbBridge`                                                           | `requireUser` obrigatório (era `if (authHeader)` opcional)                                                                    |
  | `smart-carrier-selection` | front `useSmartCarrierSelection`                                                      | `requireUser` obrigatório (era opcional)                                                                                      |
  | `check-rate-limit`        | front `useSecurityEvents` (painel admin)                                              | `requireUser` obrigatório                                                                                                     |
  | `bitrix24-integration`    | front (3 hooks) + edge `ingest-biosync`                                               | `requireUser` (aceita `service_role`, recusa anon)                                                                            |
  | `whatsapp-notification`   | front + edges `predict-delays`, `accuracy-meta-monitor`, `normalize-freight-response` | `requireUser` (idem)                                                                                                          |
  | `db-health-weekly-report` | só cron 91                                                                            | `requireInternalSecret` ou `Bearer service_role`                                                                              |
  | `accuracy-weekly-digest`  | cron 93 (massa) + front (preview)                                                     | massa exige segredo interno/`service_role`; preview segue com o Bearer do usuário                                             |
  | `execute-protocol`        | front `LogisticsMapWidget`                                                            | `requireRole(req, ["admin"])` — era só "usuário válido", e a RPC `execute_nexus_protocol` é SECURITY DEFINER sem checar papel |

  `invokeFunction` manda `Authorization: Bearer ${'$'}{SUPABASE_SERVICE_ROLE_KEY}`
  (`_shared/invokeFunction.ts:83`), e `requireUser` aceita `service_role` — por isso as chamadas
  edge→edge continuam funcionando. `supabase.functions.invoke` do front manda o JWT da sessão.

- **Gate contra regressão**: `supabase/functions/_shared/edgeAuthContract.test.ts` (novo) lê o fonte das
  **10** funções (as 8 + `db-health-snapshot` e `db-regression-monitor`, fechadas no mesmo dia) e
  reprova se a checagem sumir ou se o `Authorization` voltar a ser opcional (`if (authHeader) {`).
  4 casos, todos passando.
- **Verificado**: suíte Deno inteira → **101 passed · 0 failed · 51 ignored**;
  `deno check` sem nenhum erro novo em relação à `main` nos 8 arquivos;
  `npm run validate:no-console` OK.
- **Nota**: nenhuma das 10 está em `supabase/config.toml`, então o `verify_jwt` da plataforma segue
  valendo como primeira camada — mas ele aceita a anon key, que é pública. A checagem no código é a que
  de fato distingue quem chama.
