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

## Segunda onda (achado #4 da auditoria exaustiva de 2026-12-05)

A auditoria de 2026-12-05 (`docs/audit/2026-12-05_auditoria_exaustiva/B_fichas_pendencias.md:174`)
re-mediu e achou mais 10 functions fora da lista original, todas com `Authorization` tratado como
inteiramente ausente (nenhuma chamava `requireUser`/`requireInternalSecret`): `accuracy-meta-monitor`,
`geocode-address`, `get-weather-data`, `lalamove-api`, `lalamove-tracking`, `nexus-auto-healing`,
`normalize-freight-response`, `ocr-receipt-processor`, `predict-delays`, `rodonaves-api`. Nenhuma está
em `supabase/config.toml`, mesmo furo: `verify_jwt` da plataforma aceita a anon key, pública.
`lalamove-api` cria e cancela pedido pago na Lalamove; `predict-delays` aceita `force:true` (gasta IA,
ficha 06-08) — ambos chamáveis por qualquer um com a chave pública do bundle.

**Checagem aplicada**, por quem chama de verdade (mapeado via `grep` em `src/`, `invokeFunction` e
`cron.job` no banco):

| Função                       | Chamador real                                                                                                      | Checagem                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| `geocode-address`            | front (`useGeocoding`)                                                                                             | `requireUser` obrigatório                       |
| `get-weather-data`           | front (`useClimaAtual`)                                                                                            | `requireUser` obrigatório                       |
| `lalamove-api`               | front (`useLalamoveOrders`)                                                                                        | `requireUser` obrigatório                       |
| `lalamove-tracking`          | front (`useLalamoveTracking`)                                                                                      | `requireUser` obrigatório                       |
| `normalize-freight-response` | front (`NormalizationMapping`) + edge `nexus-webhook-receiver` (service_role)                                      | `requireUser` obrigatório (aceita service_role) |
| `ocr-receipt-processor`      | front (`DeliveryReceiptUpload`)                                                                                    | `requireUser` obrigatório                       |
| `predict-delays`             | front (`useDelayPrediction`) + edge `predict-delays-scheduled` (service_role)                                      | `requireUser` obrigatório (aceita service_role) |
| `accuracy-meta-monitor`      | front (3 hooks) + cron `accuracy-meta-monitor-daily` (manda `x-internal-secret` + `apikey`=anon, não service_role) | `requireInternalSecret` **ou** `requireUser`    |
| `nexus-auto-healing`         | front (`RealtimeStatus`, botão manual) + cron `nexus-auto-healing-daily` (idem)                                    | `requireInternalSecret` **ou** `requireUser`    |
| `rodonaves-api`              | front (3 hooks) + cron `rte-gateway-health-check` (idem, a cada 15 min)                                            | `requireInternalSecret` **ou** `requireUser`    |

Confirmado no banco (`cron.job`, somente leitura) que os 3 crons acima mandam
`Authorization: Bearer <anon_key>` — **não** `service_role` — por isso essas 3 precisam aceitar o
segredo interno como alternativa a `requireUser`, e não só `service_role` como as da primeira onda.

- **Gate contra regressão**: `supabase/functions/_shared/edgeAuthContract.test.ts` estendido com as 10
  novas (7 em `EXIGEM_REQUIRE_USER`, 3 em `EXIGEM_SEGREDO_OU_USUARIO`, novo). Total do gate: 21 funções.
- **Verificado**: `npm run validate:no-console` OK (163 arquivos). `deno test`/`deno check` — **NÃO
  VERIFICADO** nesta sessão: binário `deno` ausente neste ambiente; a CI (`ci-nexus.yml`) roda a suíte
  Deno completa, incluindo o gate estendido, no PR. Os smoke tests existentes de cada uma das 10
  (`index_test.ts`, ignorados em CI sem `VITE_SUPABASE_URL`) continuam válidos: todos só afirmam
  `status < 500` e ausência de segredo no corpo — 401 satisfaz os dois.
- **Status**: RESOLVIDO (2026-12-09) — as 10 da segunda onda fechadas. Total de functions com guarda
  de identidade no código: 21 (11 da primeira onda + 10 desta).
