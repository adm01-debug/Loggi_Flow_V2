# D — Edge functions (supabase/functions/ + config.toml) — planejado × implementado

Auditoria de 2026-12-05, HEAD `ac9d6bb`. Somente leitura. Base: código atual. Linhas citadas são do HEAD.
Inventário: **46 funções** (`ls -d supabase/functions/*/` = 47, menos `_shared`). `supabase/config.toml` declara 19;
as outras 27 caem no padrão da plataforma, **verify_jwt = true** — que aceita a *anon key* pública como JWT válido.
Lista de functions publicadas em produção: **NÃO VERIFICADO** (o MCP Supabase recusou `list_edge_functions`: "You do not have permission").

## Resumo

| Status | Qtde | Funções |
|---|---|---|
| IMPLEMENTADO | 20 | accuracy-weekly-digest, ai-logistics-assistant, check-password-breach, db-health-snapshot, db-health-weekly-report, db-regression-monitor, execute-protocol, geocode-address, health, health-check, health-probe, log-login-attempt, melhor-envio-api, predict-delays-scheduled, resend-email, scheduled-reports, send-password-reset, smart-carrier-selection, sync-risk-zones, webhook-status |
| PARCIAL | 6 | accuracy-meta-monitor, lalamove-tracking, lalamove-webhook, ocr-receipt-processor, push-send, whatsapp-notification |
| ERRADO | 8 | lalamove-api, new-device-alert, nexus-auto-healing, normalize-freight-response, notify-client-status, predict-delays, rodonaves-api, validate-login |
| INICIADO-ABANDONADO | 8 | check-rate-limit, evolution-whatsapp, external-db-bridge, get-weather-data, ingest-biosync, lgpd-erase-user, log-security-event, secure-store |
| BLOQUEADO | 3 | carrier-webhook-receiver, nexus-webhook-receiver, rodonaves-webhook |
| DESCOMISSIONAR | 1 | bitrix24-integration |
| **Total** | **46** | |

Itens fora do código (citados em docs): NÃO INICIADO 4 (`braspress-api`, `public-api`, `n8n-integration`, `nexus-api`); OBSOLETO 3 (`get-mapbox-token`, `migrate-helper`, `mcp-query`); doc aponta arquivo inexistente 1 (`_shared/service-wrapper.ts`); INICIADO-ABANDONADO 1 (`_shared/schemas/common.ts` — Zod sem nenhuma edge usando).

### 10 itens de maior impacto no negócio

1. **EDGE-validate-login-01 — Bloqueio de login por IP, país e "muitas tentativas" nunca bloqueia ninguém.** A function devolve 403/429 (`validate-login/index.ts:121,164,212,288`); o `supabase.functions.invoke` transforma qualquer status ≠ 2xx em `error`, e o front faz `if (error) return { allowed: true }` (`src/pages/auth/authUtils.ts:28`) antes do `signIn` (`src/pages/Auth.tsx:90-103`). Além disso o IP vem do corpo, escolhido pelo cliente (`validate-login/index.ts:81`; front pega de `api.ipify.org`, `authUtils.ts:7`).
2. **EDGE-lalamove-api-01 — Qualquer um com a chave pública cria e cancela pedido pago na Lalamove.** Sem auth no código (`lalamove-api/index.ts:78-170`; não está em `config.toml`, então a anon key passa no gateway). Criar pedido repassa o corpo cru (`:145-147`).
3. **EDGE-rodonaves-api-01 — Qualquer um com a chave pública lê clientes/pedidos da conta RTE e cria/cancela coleta.** Sem auth no código (`rodonaves-api/index.ts:1360-1415`; `customer-list` :1714, `pickup-create` :1792, `pickup-cancel` :1826; `sync-tracking` :1917 grava em `entregas`/`ocorrencias` com service_role). Só tem rate limit por IP, burlável por `x-forwarded-for` (`_shared/rateLimiter.ts:26-39`).
4. **EDGE-normalize-freight-response-01 — Qualquer um sobrescreve preço e prazo de qualquer cotação e dispara WhatsApp em massa.** Sem auth; `update` em `cotacoes_multicanal` por `cotacao_id` do corpo com `status: "respondido"` (`normalize-freight-response/index.ts:150-158`); qualquer exceção manda `send_normalization_alert` para todos os usuários com WhatsApp ligado (`:166-200`).
5. **EDGE-predict-delays-01 — Qualquer um força chamada de IA e dispara alerta de WhatsApp para a equipe.** Sem auth; `force: true` vem do corpo (`predict-delays/index.ts:41`) e pula o cache; cada execução nova reenvia `send_delay_alert` para cada crítico × cada usuário, sem deduplicação (`:356-382`).
6. **EDGE-notify-client-status-01 — Aviso de status ao cliente provavelmente nunca chega à function.** O trigger chama sem header `Authorization` (só `apikey` e `x-internal-secret`, `supabase/migrations/20261203230000_notificacao_status_cliente.sql:40-46`) e a function não está em `config.toml` (verify_jwt = true). NÃO VERIFICADO em runtime — conferir `net._http_response`.
7. **EDGE-nexus-auto-healing-01 — Grava data de entrega inventada e saúde do banco falsa, sem auth.** Põe `data_entrega_efetiva = updated_at` em toda entrega `entregue` sem data (`nexus-auto-healing/index.ts:41`) e grava `system_heartbeat` "database operational" com a latência do próprio loop (`:78-83`), sobrescrevendo a medição real do `health-probe`. Cron diário já manda o segredo; a function não confere.
8. **EDGE-whatsapp-notification-01 — Qualquer usuário logado manda qualquer texto para qualquer número pelo WhatsApp da empresa.** Só `requireUser` (`whatsapp-notification/index.ts:37`), ação `send_custom` com texto livre (`:271-285`).
9. **EDGE-resend-email-01 — Ação "enviar e-mail" das regras de negócio sempre falha.** O front chama `resend-email` com token de usuário (`src/hooks/logistics/useBusinessRuleEngine.tsx:31`), e a function só aceita service_role ou `x-internal-secret` (`resend-email/index.ts:27-38`) → 401 sempre.
10. **EDGE-new-device-alert-01 — Alerta de novo dispositivo registra "e-mail enviado" mesmo quando a Resend recusa.** Não confere `emailResponse.ok` (`new-device-alert/index.ts:202`) e grava `email_sent: true` (`:216`).

---

## Tabela 1 — status por função

| ID | Item planejado | Fonte (doc:linha) | Status | Evidência (arquivo:linha) | Efeito no negócio (curto) |
|---|---|---|---|---|---|
| F01 | `accuracy-meta-monitor`: alerta diário de meta de acurácia (notificação, e-mail, WhatsApp com escalonamento) | docs/agentes/integracoes.md:64; cron `20260902120000_hardening_pos_auditoria.sql:106` | PARCIAL | Sem auth no código (`accuracy-meta-monitor/index.ts:37-47`); devolve `error.message` (`:288-292`); `simulator.ts` não é importado por ninguém | Alerta funciona; qualquer um com a chave pública dispara a rodada |
| F02 | `accuracy-weekly-digest`: resumo semanal + prévia na tela | integracoes.md:64; cron hardening:107 | IMPLEMENTADO | `requireInternalSecret`/service_role (`accuracy-weekly-digest/index.ts:134-144`); front `DigestPreviewPanel.tsx:32` | Resumo semanal chega aos gestores |
| F03 | `ai-logistics-assistant`: chat de IA logística | integracoes.md:64 | IMPLEMENTADO | `requireUser` (`ai-logistics-assistant/index.ts:79`), rate limit, front `AIAssistant.tsx:100-104`; modelo `gemini-3.6-flash` (`:245`) NÃO VERIFICADO contra a API | Assistente funciona se `GOOGLE_API_KEY` existir |
| F04 | `bitrix24-integration`: CRM Bitrix24 | integracoes.md:55 | DESCOMISSIONAR | Rota `/bitrix24` (`src/App.tsx:199`); case `webhook` (`bitrix24-integration/index.ts:622`) fica atrás de `requireUser` (`:55`) — o Bitrix nunca conseguiria chamar | Decisão do dono: sair; ingest-biosync depende dela (F19) |
| F05 | `carrier-webhook-receiver`: webhook genérico de transportadora → status de entrega | integracoes.md:28 | BLOQUEADO | HMAC `CARRIER_WEBHOOK_SECRET` (`carrier-webhook-receiver/index.ts:314-315`); nenhum parceiro configurado no repo | Depende de transportadora enviar webhook assinado (contrato + segredo) |
| F06 | `check-password-breach`: senha vazada (HIBP) | integracoes.md:65 | IMPLEMENTADO | Validação de prefixo + rate limit (`check-password-breach/index.ts`), front `PasswordStrengthIndicator.tsx:117` | Aviso de senha vazada no cadastro |
| F07 | `check-rate-limit`: consulta de rate limit | integracoes.md:64 | INICIADO-ABANDONADO | Front manda `{action, identifier}` (`src/hooks/security/useSecurityEvents.ts:110-113`), a function exige `{ip_address, endpoint}` (`check-rate-limit/index.ts:68-79`) → 400; e `checkRateLimit` do hook não é usado por nenhum componente | Nada; ledger próprio não limita ninguém |
| F08 | `db-health-snapshot`: foto horária da saúde do banco | integracoes.md:66; cron hardening:104 | IMPLEMENTADO | Auth interna (`db-health-snapshot/index.ts:21-31`) | Painel de saúde do banco alimentado |
| F09 | `db-health-weekly-report`: relatório semanal por e-mail | integracoes.md:66; cron hardening:105 | IMPLEMENTADO | Auth interna (`db-health-weekly-report/index.ts:147-157`) | Relatório semanal (se `RESEND_API_KEY`) |
| F10 | `db-regression-monitor`: regressão de queries a cada 15 min | integracoes.md:66; cron hardening:103 | IMPLEMENTADO | Auth interna (`db-regression-monitor/index.ts:26-36`) | Alerta de lentidão do banco |
| F11 | `evolution-whatsapp`: envio/status WhatsApp (Evolution) | integracoes.md:54 | INICIADO-ABANDONADO | Hook `useEvolutionWhatsApp` sem nenhum consumidor (grep em `src/`); duplica `whatsapp-notification` | Código mantido sem uso |
| F12 | `execute-protocol`: protocolo Nexus por veículo | integracoes.md:66 | IMPLEMENTADO | `requireRole(['admin'])` (`execute-protocol/index.ts:25`), front `LogisticsMapWidget.tsx:1066`; efeito depende da RPC (ver Checar no banco) | Ação de admin no mapa |
| F13 | `external-db-bridge`: ponte para banco Supabase externo | integracoes.md:63 | INICIADO-ABANDONADO | Admin (`external-db-bridge/index.ts:144`); hook `useExternalDbBridge` só exportado em `src/hooks/index.ts`, sem consumidor; exige `EXTERNAL_SUPABASE_*` | Nada usa |
| F14 | `geocode-address`: endereço → coordenada (Nominatim/ViaCEP/Photon) | integracoes.md:61 | IMPLEMENTADO | Front `useDeliveryRoutes.tsx:84`, `useGeocoding.tsx:28`; sem auth e sem rate limit | Mapa de rotas geocodifica; abuso pode banir o IP do Supabase no Nominatim |
| F15 | `get-weather-data`: clima por coordenada | integracoes.md:62 | INICIADO-ABANDONADO | Só citada em `src/pages/APIDocumentation.tsx:68`; nenhum invoke; clima real é lido por `_shared/weather.ts` em outras functions | Nada usa |
| F16 | `health`: health check público para monitor externo | config.toml (Etapa 012) | IMPLEMENTADO | `health/index.ts`; nenhum monitor externo configurado no repo (só teste `health/index_test.ts:12`) | Endpoint pronto; ninguém olha |
| F17 | `health-check`: saúde do sistema para o painel | integracoes.md:34 | IMPLEMENTADO | `requireUser` (`health-check/index.ts`), front `useNexusHealth.ts:71`, `systemTester.ts:29` | Indicador de saúde na tela |
| F18 | `health-probe`: sonda de 5 min (banco, storage, auth, API) | config.toml (Ficha 07-13); cron `20261202210000_cron_health_probe.sql:60-70` | IMPLEMENTADO | Auth interna (`health-probe/index.ts:84-88`); front lê `system_heartbeat` (`src/lib/systemHealth.ts`) | Status real por serviço |
| F19 | `ingest-biosync`: telemetria de batimento do motorista | integracoes.md (não listada) | INICIADO-ABANDONADO | Nenhum chamador (front, cron ou edge); alerta crítico vai para Bitrix (`ingest-biosync/index.ts:140`) | Nada usa; alerta crítico morre com o Bitrix |
| F20 | `lalamove-api`: cotação, criar, consultar, cancelar pedido | integracoes.md:44 | ERRADO | Sem auth (`lalamove-api/index.ts:78-170`); headers v2 `X-LLM-Country/X-LLM-Market` (`:48-49`) enquanto `lalamove-tracking` usa `Market: BR` (`lalamove-tracking/index.ts:88`); corpo não vai em `{data:…}` e cancelamento é `PUT …/cancel` (`parse.ts:90-96`) — formato v3 NÃO VERIFICADO contra a doc da Lalamove | Pedido pago aberto a terceiros; cotação/pedido podem falhar na API v3 |
| F21 | `lalamove-tracking`: detalhe do pedido e posição do motorista | integracoes.md:44 | PARCIAL | Ambiente decidido no servidor (`_shared/lalamoveAmbiente.ts`); sem auth; devolve mensagem do parceiro ao cliente (`lalamove-tracking/index.ts:181-185`) | Rastreio funciona; dados do pedido expostos a quem tem a chave pública |
| F22 | `lalamove-webhook`: eventos de status da Lalamove | integracoes.md:26,44 | PARCIAL | Assinatura lida do header `x-lalamove-signature` (`lalamove-webhook/index.ts:60`); `JSON.parse` antes da assinatura (`:67`) → corpo inválido dá 500, não 401. Se a Lalamove v3 manda a assinatura no corpo, todo webhook real leva 401 — NÃO VERIFICADO | Status automático pode nunca entrar |
| F23 | `lgpd-erase-user`: apagar titular (LGPD) | integracoes.md:65 | INICIADO-ABANDONADO | Sem tela (só `APIDocumentation.tsx`); apaga só `profiles` e `auth.users` (`lgpd-erase-user/index.ts:68,84`) — demais tabelas com PII não tratadas | Pedido de exclusão LGPD não tem caminho na UI |
| F24 | `log-login-attempt`: registrar tentativa de login | integracoes.md:65 | IMPLEMENTADO | Pública por desenho, rate limit (`log-login-attempt/index.ts`), front `authUtils.ts:37`; aceita `ip_address` livre | Histórico de login; pode ser envenenado |
| F25 | `log-security-event`: evento de segurança + alerta e-mail/Slack | integracoes.md:31,56 | INICIADO-ABANDONADO | `logEvent` do hook nunca é chamado (grep `src/`); `useMFA.ts:176-179` grava direto na tabela | Alerta de segurança crítico nunca sai por aqui |
| F26 | `melhor-envio-api`: cotação, etiqueta, compra de frete | integracoes.md:46 | IMPLEMENTADO | `requireRole(['admin','user'])` (`melhor-envio-api/index.ts:49`); devolve `error.message` (`:428`); `comprarFretes` (`:198`) aberto a qualquer papel | Funciona; qualquer usuário gasta saldo |
| F27 | `new-device-alert`: e-mail de novo dispositivo | integracoes.md:56 | ERRADO | Não confere `emailResponse.ok` (`new-device-alert/index.ts:202`); grava `email_sent: true` (`:216`) | Registro diz que avisou quando não avisou |
| F28 | `nexus-auto-healing`: reparo de inconsistências | integracoes.md:66; cron `20261203200000_cron_nexus_auto_healing.sql:31-46` | ERRADO | Sem auth; data inventada (`nexus-auto-healing/index.ts:41`, coletas idem); heartbeat falso (`:78-83`); erros de select ignorados | Data de entrega falsa em relatório/SLA; saúde do banco mascarada |
| F29 | `nexus-webhook-receiver`: gateway de cotações por webhook | integracoes.md:29; tela `ConfiguracoesFrete.tsx:279` | BLOQUEADO | HMAC `NEXUS_WEBHOOK_SECRET` (`nexus-webhook-receiver/index.ts:173-175`); respeita `freight_integration_mappings` | Depende de transportadora enviar cotação assinada |
| F30 | `normalize-freight-response`: extrair preço/prazo de resposta de transportadora | integracoes.md:47 | ERRADO | Sem auth; update livre de cotação (`:150-158`); WhatsApp em massa no erro (`:166-200`) | Preço de cotação adulterável; spam de WhatsApp |
| F31 | `notify-client-status`: WhatsApp ao cliente na mudança de status | migration `20261203230000_notificacao_status_cliente.sql` | ERRADO | Trigger sem `Authorization` (migration :40-46) × verify_jwt padrão; devolve `detail` interno (`notify-client-status/index.ts:108,114,134`); sem teste | Cliente provavelmente não é avisado (confirmar no banco) |
| F32 | `ocr-receipt-processor`: OCR de comprovante | integracoes.md:60 | PARCIAL | OCR não implementado, stub honesto (`ocr-receipt-processor/index.ts:46-68`, `ocr_status: 'not_implemented'`); sem auth; baixa qualquer arquivo do bucket `documents` com service_role | Comprovante segue revisão manual |
| F33 | `predict-delays`: previsão de atraso com IA | integracoes.md:64 | ERRADO | Sem auth; `force` do corpo (`:41`); alertas repetidos sem dedupe (`:356-382`) | Custo de IA e WhatsApp disparáveis por terceiros |
| F34 | `predict-delays-scheduled`: rodada a cada 30 min | integracoes.md:30; cron hardening:102 | IMPLEMENTADO | Auth interna (`predict-delays-scheduled/index.ts:34-44`); dedupe de alerta interno; devolve `message` cru (`:186-188`, atrás de auth) | Notificação interna de risco |
| F35 | `push-send`: notificação push | ficha 05-06 | PARCIAL | Só "teste para mim" no front (`usePushNotifications.tsx:27,240`); nenhum evento de servidor chama `push-send`; `createClient(url, tokenDoUsuario)` usa o JWT do usuário como `apikey` (`push-send/index.ts:89`) — risco de 401 NÃO VERIFICADO | Push não avisa de nada real |
| F36 | `resend-email`: envio de e-mail interno | integracoes.md:32,56 | IMPLEMENTADO | Auth interna (`resend-email/index.ts:27-38`); chamadores edge OK; chamador do front quebrado (EDGE-resend-email-01) | E-mails internos saem; regra "enviar e-mail" não |
| F37 | `rodonaves-api`: gateway completo RTE | integracoes.md:45 | ERRADO | Sem auth (`rodonaves-api/index.ts:1360-1415`); erro de gateway exposto em `health-all`/`unit-to-city` (`:429,519,757`); formato da cotação (RTE-001, `:856-865`) NÃO VERIFICADO contra o parceiro | Dados de cliente e coleta expostos |
| F38 | `rodonaves-webhook`: eventos da RTE | integracoes.md:27,45 | BLOQUEADO | HMAC `RODONAVES_WEBHOOK_SECRET` (`rodonaves-webhook/index.ts:66-70`); nenhum chamador; RTE enviar webhook = NÃO VERIFICADO | Rastreio RTE automático só por polling |
| F39 | `scheduled-reports`: relatórios agendados por e-mail | integracoes.md:56; cron `20261202160000_cron_relatorios_agendados.sql:61-75` | IMPLEMENTADO | Interna para `run_due`, usuário pelas claims nas demais (`scheduled-reports/index.ts:41-60`); front `useScheduledReports.tsx` | Relatórios saem no horário |
| F40 | `secure-store`: cifrar/decifrar campo | integracoes.md:65 | INICIADO-ABANDONADO | Sem chamador (só `APIDocumentation.tsx`); `encryptField` não é usado em outro lugar; usa `auth.getClaims` com `supabase-js@2.45.4` (`secure-store/index.ts:4,43`) — método possivelmente ausente nessa versão (NÃO VERIFICADO); rate limit antes da auth (`:16`); qualquer usuário decifra qualquer texto cifrado | Nada cifrado hoje |
| F41 | `send-password-reset`: admin aprova reset de senha | integracoes.md:57 | IMPLEMENTADO | Admin via `user_roles`, `generateLink` + `resend-email`; fallback de URL é o Vercel (`send-password-reset/index.ts:148-149`) | Reset por aprovação funciona |
| F42 | `smart-carrier-selection`: escolha de transportadora | integracoes.md:47 | IMPLEMENTADO | `requireUser` (`smart-carrier-selection/index.ts:23`), user_id das claims, grava `freight_decisions` | Sugestão de transportadora |
| F43 | `sync-risk-zones`: zonas de risco por clima | migration `20261203220000_risk_zones_produtor.sql:40-55` | IMPLEMENTADO | Auth interna (`sync-risk-zones/index.ts:33-43`); devolve `detail` (`:148`); sem teste | Mapa com zona de risco real |
| F44 | `validate-login`: bloqueio por IP/país/tentativas | integracoes.md:65 | ERRADO | Ver EDGE-validate-login-01/02 | Proteção de login inexistente na prática |
| F45 | `webhook-status`: webhook de saída para clientes | integracoes.md:33; migration `20261203190000_webhook_saida_status.sql:80` | IMPLEMENTADO | Admin ou interna (`webhook-status/index.ts:32`), HMAC por webhook, timeout 10 s; sem reenvio de falha | Cliente recebe status; falha não é reenviada |
| F46 | `whatsapp-notification`: WhatsApp de status/alerta | integracoes.md:55 | PARCIAL | Usa Evolution, não A-Ticket; `send_custom` livre (`:271-285`); devolve corpo do parceiro (`:326`) | Funciona; abuso por qualquer usuário |

### Itens citados em docs que não existem no código

| ID | Item planejado | Fonte (doc:linha) | Status | Evidência | Efeito no negócio |
|---|---|---|---|---|---|
| D01 | `get-mapbox-token` "implantada" | ESTADO_ATUAL.md:341,374 | OBSOLETO | Não existe em `supabase/functions/`; nenhum uso em `src/` (grep `get-mapbox-token\|VITE_MAPBOX_TOKEN` = 0) | Doc promete Mapbox que o app não usa |
| D02 | `braspress-api` (etapa 019) | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:177 | NÃO INICIADO | Pasta inexistente | Sem Braspress |
| D03 | `public-api` | docs/pendencias/01-07-public-api.md:19 | NÃO INICIADO | Pasta inexistente | Sem API para parceiros |
| D04 | `n8n-integration` | docs/pendencias/01-06-n8n-integration.md:4 | NÃO INICIADO | Pasta inexistente | — (decisão do dono) |
| D05 | `nexus-api` | docs/pendencias/03-19-cotacao-api-simulada.md:9 | NÃO INICIADO | Pasta inexistente | — |
| D06 | `migrate-helper`, `mcp-query` | ESTADO_ATUAL.md:144-153,301 | OBSOLETO | Fora do repo; doc já registra 404 | — |
| D07 | `_shared/service-wrapper.ts` | docs/agentes/integracoes.md:19 | OBSOLETO | `ls` → arquivo não existe | Doc manda usar arquivo inexistente |
| D08 | Schemas Zod nas edges (`_shared/schemas/common.ts`) | MELH-7.2; integracoes.md:18 | INICIADO-ABANDONADO | Nenhuma edge importa `schemas/` (só `tests/contracts/nexus-contracts.spec.ts`); validação real é manual (`_shared/validate.ts` + `parse.ts`) em 18 functions | Validação existe, mas não pelo caminho documentado |

### Funções no código sem chamador real (nem front, nem cron, nem outra edge)

`get-weather-data`, `external-db-bridge`, `evolution-whatsapp`, `ingest-biosync`, `secure-store`, `lgpd-erase-user`, `log-security-event` (mutation exportada, nunca chamada), `check-rate-limit` (mutation exportada, nunca chamada, contrato errado), `rodonaves-webhook` e `carrier-webhook-receiver` (dependem de parceiro externo sem evidência de configuração), `health` (só monitor externo, não configurado). `src/pages/APIDocumentation.tsx` cita várias delas, mas é página de documentação, não chamada.

---

## Tabela 2 — matriz técnica (uma linha por função)

Legenda: JWT = verify_jwt efetivo (`config.toml`; ausente = true/padrão, aceita anon key). Auth = o que o código confere. Entrada: `validate` = `_shared/validate.ts`/`parse.ts` manual; Zod = nenhum. CORS = `_shared/cors.ts` (cai em `*` sem `ALLOWED_ORIGINS`, `cors.ts:22`). Timeout: `safeFetch` tem 10 s padrão (`_shared/safeFetch.ts:110`). Nenhum segredo tem fallback hardcoded além dos listados.

| Função | Quem chama | JWT | Auth real | Entrada | Vaza erro interno | Rate limit | Timeout/CB | Segredos (fallback) | TODO/mock | Teste |
|---|---|---|---|---|---|---|---|---|---|---|
| accuracy-meta-monitor | cron diário | padrão | **nenhuma** | manual mínima | **sim** :288 | não | invokeFunction 10 s | APP_URL (`?? ""`) | `simulator.ts` morto | 4 deno |
| accuracy-weekly-digest | cron + DigestPreviewPanel | padrão | interna/service_role; prévia = usuário | manual | não | não | invokeFunction | — | — | deno + contrato |
| ai-logistics-assistant | AIAssistant (fetch) | true | requireUser | validate | não (só ValidationError) | sim | safeFetch | GOOGLE_API_KEY | — | deno |
| bitrix24-integration | IntegracaoBitrix, useIntegrationValidation, ingest-biosync | padrão | requireUser (+HMAC inútil atrás dele) | manual | não | não | safeFetch | BITRIX24_WEBHOOK_URL (ou tabela) | — | deno |
| carrier-webhook-receiver | parceiro externo | false | HMAC fail-closed | validate | não | sim | — | CARRIER_WEBHOOK_SECRET | — | 2 deno + contrato |
| check-password-breach | PasswordStrengthIndicator | padrão | pública (desenho) | regex | não | sim | safeFetch | — | — | deno |
| check-rate-limit | nenhum (hook sem uso) | padrão | requireUser | manual | não | ledger próprio | — | — | — | 2 deno |
| db-health-snapshot | cron 1 h | padrão | interna/service_role | — | não | não | — | — | — | deno |
| db-health-weekly-report | cron semanal | padrão | interna/service_role | — | não | não | safeFetch | RESEND_API_KEY | — | deno + contrato |
| db-regression-monitor | cron 15 min | padrão | interna/service_role | — | não | não | — | — | — | deno |
| evolution-whatsapp | nenhum | false | requireRole admin/user | validate (lista de instâncias) | não | sim | CB + safeFetch | EVOLUTION_* ; INSTANCE_NAME `|| "PRINCIPAL"` | — | deno + contrato |
| execute-protocol | LogisticsMapWidget | padrão | requireRole admin | manual | não | não | — | — | — | deno |
| external-db-bridge | nenhum | padrão | requireRole admin | validate + allowlist fail-closed | não | não | — | EXTERNAL_SUPABASE_*, EXTERNAL_DB_ALLOWED_* (`?? ""`) | — | deno |
| geocode-address | useDeliveryRoutes, useGeocoding, useIntegrationValidation | padrão | **nenhuma** | manual | não | **não** | safeFetch 6-8 s | — | — | deno |
| get-weather-data | nenhum | padrão | **nenhuma** | manual | não (status 400 para erro interno) | não | safeFetch 8 s | OPENWEATHER_API_KEY | — | deno |
| health | nenhum real | false | pública (desenho) | — | não | não | 5 s | — | — | deno (rede real) |
| health-check | useNexusHealth, systemTester | false | requireUser | — | não | não | 5 s + CB | — | — | deno |
| health-probe | cron 5 min | false | interna/service_role | — | não | não | 5 s | — | — | 2 deno |
| ingest-biosync | nenhum | padrão | requireRole admin/user | validate | não | não | — | — | — | deno + contrato |
| lalamove-api | useLalamoveOrders (CotacaoMultiCanal) | padrão | **nenhuma** | validate (rota) | não | **não** | CB + safeFetch | LALAMOVE_API_KEY/SECRET `|| ''`; BASE_URL `|| 'https://rest.lalamove.com'` | — | deno + contrato |
| lalamove-tracking | useLalamoveTracking (RastreamentoMotorista), useIntegrationValidation | padrão | **nenhuma** | validate | **sim** :185 | não | CB + safeFetch | LALAMOVE_*, LALAMOVE_SANDBOX | — | deno |
| lalamove-webhook | parceiro externo | false | HMAC header (formato NÃO VERIFICADO) | validate | não | sim | — | LALAMOVE_API_SECRET | — | deno |
| lgpd-erase-user | nenhum | padrão | admin via user_roles | manual | não | não | — | — | — | deno + contrato |
| log-login-attempt | Auth.tsx | padrão | pública (desenho) | manual | não | sim | — | — | — | deno |
| log-security-event | nenhum | false | requireUser (sub forçado) | manual | não | sim | safeFetch | RESEND_API_KEY, SECURITY_ALERT_EMAIL, SECURITY_SLACK_WEBHOOK_URL | — | deno |
| melhor-envio-api | useMelhorEnvio (GestaoMelhorEnvio), useIntegrationValidation | false | requireRole admin/user | validate | **sim** :428 | sim | CB + safeFetch | MELHOR_ENVIO_TOKEN/SANDBOX/CONTACT_EMAIL | — | 2 deno + contrato |
| new-device-alert | NewDeviceDetector | padrão | requireUser (destino = e-mail do token) | manual | não | sim | safeFetch | RESEND_API_KEY | — | deno |
| nexus-auto-healing | cron diário + botão RealtimeStatus | padrão | **nenhuma** (só exige POST) | — | não | não | — | — | — | deno |
| nexus-webhook-receiver | parceiro externo (endereço exibido na tela) | false | HMAC fail-closed | validate | não | sim | — | NEXUS_WEBHOOK_SECRET | — | deno + contrato |
| normalize-freight-response | ResponseConsole, NormalizationMapping, nexus-webhook-receiver | padrão | **nenhuma** | validate parcial | não | **não** | safeFetch | OPENAI_API_KEY | — | deno + contrato |
| notify-client-status | trigger `entregas_notify_client_status` | padrão | interna/service_role | manual | **sim** :108-134 | não | invokeFunction | — | — | **nenhum** |
| ocr-receipt-processor | DeliveryReceiptUpload, ConfiguracoesFrete | padrão | **nenhuma** | validate + contrato | não | não | — | — | **OCR não implementado** | deno + contrato |
| predict-delays | useDelayPrediction, predict-delays-scheduled | true | **nenhuma** | — | não | sim (IP) | CB + safeFetch | GOOGLE_API_KEY (`!`) | — | deno + contrato |
| predict-delays-scheduled | cron 30 min | false | interna/service_role | — | sim (atrás de auth) | não | invokeFunction | — | — | deno |
| push-send | usePushNotifications (PushNotificationCard) | padrão | usuário (só para si) ou service_role | manual | não | sim (antes da auth) | safeFetch | VAPID_* | — | deno + contrato |
| resend-email | edges internas; **useBusinessRuleEngine (quebrado)** | false | interna/service_role | validate | não | sim | safeFetch | RESEND_API_KEY | — | deno + 2 contratos |
| rodonaves-api | ~15 componentes RTE + cron 15 min | padrão | **nenhuma** | validate parcial | parcial (:429,519,757) | sim (IP) | timeout por gateway + CB | RODONAVES_*; CNPJ `|| ""` | — | deno + 2 contratos |
| rodonaves-webhook | parceiro externo | false | HMAC fail-closed | validate | não | sim | — | RODONAVES_WEBHOOK_SECRET | — | deno |
| scheduled-reports | useScheduledReports + cron 10 min | padrão | interna (run_due) / usuário | validate | não | não | CB + safeFetch | RESEND_API_KEY | — | 4 deno + 2 contratos |
| secure-store | nenhum | true | getClaims (versão antiga) | manual | não | sim (antes da auth) | — | FIELD_ENCRYPTION_KEY | — | deno + contrato |
| send-password-reset | AprovacaoResetSenha | padrão | admin via user_roles | manual | não | sim | invokeFunction | — | — | deno |
| smart-carrier-selection | useSmartCarrierSelection | true | requireUser | validate | não | não | — | — | — | deno + 2 contratos |
| sync-risk-zones | cron 30 min | padrão | interna/service_role | — | **sim** :148 | não | safeFetch (clima) | OPENWEATHER_API_KEY | — | **nenhum** |
| validate-login | Auth.tsx | padrão | pública (desenho) | manual | não | **não** | safeFetch (http://ip-api.com) | — | — | deno |
| webhook-status | trigger `fn_webhook_status_alterado` | false | interna ou admin | validate | não | não | 10 s | — | — | deno + contrato |
| whatsapp-notification | notify-client-status, predict-delays, accuracy-meta-monitor, normalize-freight-response (hook do front sem uso) | padrão | requireUser | manual | **sim** :326 | sim | safeFetch | EVOLUTION_* ; INSTANCE `|| "PRINCIPAL"` | — | deno |

Testes: `deno test supabase/functions/` roda no job required `quality-gate` (`.github/workflows/ci-nexus.yml:102`). Só `notify-client-status` e `sync-risk-zones` não têm teste.

---

## Achados numerados

**Segurança — functions sem auth (gateway aceita a anon key pública)**
- EDGE-lalamove-api-01 — cria/cancela pedido pago sem auth (`lalamove-api/index.ts:78-170`).
- EDGE-lalamove-api-02 — headers v2 (`:48-49`) × `Market: BR` no tracking; corpo sem `{data}`; cancel `PUT …/cancel` (`parse.ts:90-96`). Formato v3 NÃO VERIFICADO contra a doc oficial.
- EDGE-lalamove-api-03 — `body.stops.map` sem validar `stops` (`:115-120`) → 500 genérico em vez de 400.
- EDGE-lalamove-tracking-01 — sem auth; devolve mensagem do parceiro (`:181-185`).
- EDGE-rodonaves-api-01 — sem auth em ~60 ações, incluindo clientes, pedidos, coleta e gravação em `entregas` (`:1360-1415`, `:1917`).
- EDGE-rodonaves-api-02 — mensagens de erro do gateway devolvidas em `health-all`, `unit-to-city`, `delivery-receipt-by-protocols` (`:429,519,757`).
- EDGE-rodonaves-api-03 — formato da cotação (RTE-001, `:856-865`): NÃO VERIFICADO contra o parceiro (sem acesso à API).
- EDGE-normalize-freight-response-01 — sem auth; reescreve cotação (`:150-158`); `update` ignora erro.
- EDGE-normalize-freight-response-02 — erro de qualquer chamada dispara WhatsApp para todos (`:166-200`).
- EDGE-predict-delays-01 — sem auth; `force` do corpo (`:41`).
- EDGE-predict-delays-02 — alerta de WhatsApp repetido a cada rodada não cacheada, sem dedupe (`:356-382`).
- EDGE-predict-delays-03 — modelo `gemini-3.6-flash` (`:234`, também `ai-logistics-assistant:245`): nome NÃO VERIFICADO contra a API do Google.
- EDGE-nexus-auto-healing-01 — sem auth, embora o cron mande `x-internal-secret` (migration `20261203200000:42`).
- EDGE-nexus-auto-healing-02 — `data_entrega_efetiva`/`data_efetiva_coleta` inventadas a partir de `updated_at` (`:41`, coletas idem).
- EDGE-nexus-auto-healing-03 — `system_heartbeat` "database operational" com latência falsa (`:78-83`), por cima do `health-probe`; `upsert` sem `onConflict`.
- EDGE-nexus-auto-healing-04 — `supabase-js@2.7.1` (`:2`), muito anterior às outras.
- EDGE-accuracy-meta-monitor-01 — sem auth; devolve `error.message` (`:288-292`).
- EDGE-accuracy-meta-monitor-02 — `simulator.ts` sem consumidor fora do teste.
- EDGE-ocr-receipt-processor-01 — sem auth; baixa arquivo do bucket `documents` com service_role a partir de `storagePath` do corpo (`:44-46`).
- EDGE-ocr-receipt-processor-02 — OCR não implementado (`:58-68`), status 400 para erro interno.
- EDGE-geocode-address-01 — sem auth e sem rate limit; abuso pode fazer o Nominatim banir o IP de saída.
- EDGE-get-weather-data-01 — sem chamador; erro interno responde 400.

**Login e segurança de conta**
- EDGE-validate-login-01 — front trata 403/429 como "permitido" (`authUtils.ts:28`).
- EDGE-validate-login-02 — IP vem do corpo (`validate-login/index.ts:81`); a checagem roda só no navegador antes do `signIn`, então quem chama o Supabase Auth direto pula tudo.
- EDGE-validate-login-03 — geolocalização por `http://ip-api.com` sem TLS (`:30`) e sem rate limit na function.
- EDGE-log-login-attempt-01 — qualquer um com a anon key insere tentativas falhas com qualquer IP/e-mail (envenena lockout e histórico).
- EDGE-new-device-alert-01 — sucesso falso (`:202,216`).
- EDGE-new-device-alert-02 — `device_info` do cliente vai sem escape para o HTML do e-mail (`:147-171`).
- EDGE-secure-store-01 — sem chamador; decifra qualquer texto para qualquer usuário autenticado (sem dono).
- EDGE-secure-store-02 — `auth.getClaims` com `supabase-js@2.45.4` (`:4,43`): se o método não existe nessa versão, toda chamada dá 500 (NÃO VERIFICADO).
- EDGE-secure-store-03 / EDGE-push-send-02 — rate limit antes da auth grava `rate_limit_logs` para anônimo (`secure-store:16`, `push-send:54`).
- EDGE-log-security-event-01 — sem consumidor; quando usado, qualquer usuário manda `severity: critical` e dispara e-mail/Slack para a segurança.
- EDGE-check-rate-limit-01 — contrato do front ≠ da function; mutation sem uso; ledger isolado não limita nada.
- EDGE-lgpd-erase-user-01 — sem tela; apaga só `profiles` + `auth.users` (exclusão física, sem tratar outras tabelas com PII).

**Mensageria**
- EDGE-whatsapp-notification-01 — `send_custom` livre para qualquer usuário.
- EDGE-whatsapp-notification-02 — devolve corpo do Evolution (`:326`).
- EDGE-whatsapp-notification-03 — docs dizem A-Ticket (`ATICKET_*`) e link `lovable.app`; o código usa Evolution (`EVOLUTION_*`) e não tem link.
- EDGE-evolution-whatsapp-01 — sem consumidor; segunda function de WhatsApp para o mesmo provedor.
- EDGE-notify-client-status-01 — trigger sem `Authorization` × verify_jwt padrão (provável 401 no gateway).
- EDGE-notify-client-status-02 — lê `envio.error`/devolve `detail` interno (`:108-134`); sem teste.
- EDGE-resend-email-01 — chamada do front sempre 401 (regra de negócio "enviar e-mail").
- EDGE-push-send-01 — nenhum evento de servidor dispara push; só teste para si.
- EDGE-push-send-03 — JWT do usuário passado como `apikey` (`:89`): risco de 401 (NÃO VERIFICADO).

**Integrações**
- EDGE-lalamove-webhook-01 — assinatura esperada em header; `JSON.parse` antes da assinatura (`:60,67`).
- EDGE-melhor-envio-api-01 — devolve `error.message` (`:428`).
- EDGE-melhor-envio-api-02 — compra de frete (`comprarFretes`, `:198`) liberada para papel `user`; sem papel mais restrito para gasto.
- EDGE-external-db-bridge-01 — sem consumidor; exige segredos `EXTERNAL_SUPABASE_*`.
- EDGE-ingest-biosync-01 — sem chamador; alerta crítico depende do Bitrix (`:140`).
- EDGE-bitrix24-integration-01 — DESCOMISSIONAR: function, rota `/bitrix24`, hooks `useBitrixEntregaSync`/`useIntegrationValidation` (teste Bitrix), tabelas `bitrix_sync_*`, secret `BITRIX24_WEBHOOK_URL`.
- EDGE-bitrix24-integration-02 — case `webhook` (`:622`) inalcançável pelo Bitrix por causa do `requireUser` (`:55`).
- EDGE-webhook-status-01 — entrega sem reenvio (falha fica só em `webhook_deliveries`).
- EDGE-sync-risk-zones-01 — devolve `detail` (`:148`); sem teste.
- EDGE-predict-delays-scheduled-01 — devolve `message` cru (`:186-188`), atrás de auth (baixo).

**Transversais**
- EDGE-_shared-cors-01 — CORS cai em `*` sem `ALLOWED_ORIGINS` (`_shared/cors.ts:22,47-52`); valor em produção NÃO VERIFICADO.
- EDGE-_shared-ratelimit-01 — IP do rate limit vem de `x-forwarded-for` (`_shared/rateLimiter.ts:36-39`), controlado pelo cliente.
- EDGE-_shared-versions-01 — 7 versões de `supabase-js` (`@2.7.1` ×3, `@2.38.4`, `@2.39.7`, `@2.45.0`, `@2.45.4` ×3, `@2.49.1` ×2, `@2` sem pin ×34).
- EDGE-deploy-01 — `deploy-functions.yml` publica **todas** as functions (inclusive Bitrix) com `supabase/setup-cli` `version: latest` (`.github/workflows/deploy-functions.yml:37-45`), sem smoke depois.
- EDGE-config-01 — 27 functions fora do `config.toml` dependem do padrão verify_jwt = true, que aceita a anon key: "não estar no config" não protege nada.

---

## Divergências com o relatório de 2026-12-05

1. **"10 edge functions sem autenticação" (07-06/FRONT-018/1128-01):** número confirmado; o relatório só nomeia 4. Lista exata: accuracy-meta-monitor, geocode-address, get-weather-data, lalamove-api, lalamove-tracking, nexus-auto-healing, normalize-freight-response, ocr-receipt-processor, predict-delays, rodonaves-api. Ficou de fora o efeito mais grave de predict-delays e normalize-freight-response: disparo de WhatsApp em massa por terceiros.
2. **B-06 "5 funções devolvem mensagem interna":** hoje são 8: accuracy-meta-monitor, melhor-envio-api, notify-client-status, sync-risk-zones, whatsapp-notification, lalamove-tracking, rodonaves-api (parcial) e predict-delays-scheduled (atrás de auth).
3. **MELH-7.2 "validação de entrada nas edges — anunciada e não existe":** exagerado. Zod de fato é usado por 0 de 46, mas 18 functions validam entrada à mão (`_shared/validate.ts` + `parse.ts`). Status correto: PARCIAL.
4. **Item 64 / AGENTS.md / integracoes.md "ref morto `uwbpzfcysppwikfpnzok` no `index.html` e em `send-password-reset`":** desatualizado. O grep em `supabase/functions` e `index.html` dá 0, e o fallback agora é `https://loggi-flow-v2.vercel.app` (`send-password-reset/index.ts:148-149`).
5. **Docs de agente desatualizados, confirmados e ampliados** (`docs/agentes/integracoes.md`): "43 deployáveis" (são 46); "deploy-functions é manual" (`:74`, é automático no push para main); "nexus-auto-healing sem cron" (`:66`, existe cron `20261203200000`); `health-check` "auth não bloqueante" (`:34`, hoje bloqueia); `webhook-status` "Authorization obrigatório" (hoje é admin ou segredo interno); evolution/melhor-envio "requireUser" (são `requireRole`); WhatsApp "A-Ticket" (é Evolution); `service-wrapper.ts` inexistente; faltam health-probe, notify-client-status, sync-risk-zones e push-send.
6. **ESTADO_ATUAL.md:** "`get-mapbox-token` implantada" (:341,374) — não existe no repo nem no front; "db-health-weekly-report sem agendador e 0 chamadores" (:455) — há cron no repo (`20260902120000:105`), falta só confirmar no banco.
7. **O relatório não pegou:** validate-login aberto quando bloqueia (item 1 do top 10); notify-client-status sem `Authorization`; resend-email quebrado no front; check-rate-limit com contrato errado e sem uso; log-security-event sem uso; new-device-alert com sucesso falso; nexus-auto-healing sobrescrevendo o heartbeat real; whatsapp-notification `send_custom`; secure-store com `getClaims` em versão antiga; headers v2 da Lalamove; webhook do Bitrix inalcançável; push-send usando o JWT como `apikey`; deploy publicando todas as functions com CLI `latest`.
8. **CORS `*` sem `ALLOWED_ORIGINS` (B-07):** confirmado em `_shared/cors.ts:22`.
9. **RTE-001 / RTE-082 (formato Rodonaves):** não reconfirmei contra o parceiro — NÃO VERIFICADO (sem acesso à API RTE).
10. **PROD-EDGE / H-09 (lista de functions publicadas):** continua sem lista; o MCP Supabase recusou `list_edge_functions` por permissão.

---

## Checar no banco

(Projeto `jvfhclubfpxrtrrazrgr`, somente leitura.)

1. **notify-client-status:** `SELECT status_code, content, created FROM net._http_response ORDER BY created DESC LIMIT 50` — procurar 401 vindos de `/functions/v1/notify-client-status`. Confirmar trigger `entregas_notify_client_status` em `public.entregas` e a função `public.notify_client_delivery_status`. Flag `feature_flags.key = 'whatsapp_notifications_enabled'` (`is_enabled`).
2. **Cron:** existência e `job_run_details` recentes de `db-regression-monitor-15m`, `db-health-snapshot-hourly`, `db-health-weekly-report`, `predict-delays-every-30min`, `accuracy-meta-monitor-daily`, `accuracy-weekly-digest-monday`, `rte-gateway-health-check`, `scheduled-reports-run-due`, `system-heartbeat-probe-5m`, `nexus-auto-healing-daily`, `risk-zones-sync`; e que `system-heartbeat-1m` foi removido.
3. **Vault:** existem `project_url`, `anon_key`, `internal_fn_secret` em `vault.decrypted_secrets` (só os nomes).
4. **webhook-status:** `public.fn_webhook_status_alterado(text,uuid,text,text,text,text)` e triggers em `coletas`/`entregas`; `client_webhooks` com `active = true`; `webhook_deliveries` com `response_status` ≠ 2xx.
5. **nexus-auto-healing:** contagem de `entregas` com `status='entregue'` e `data_entrega_efetiva = updated_at`, e de `coletas` com `data_efetiva_coleta = updated_at` (escritas inventadas); linhas em `system_integrity_logs` com `action_type='data_repair'`; constraint única/PK de `system_heartbeat` em `service_name` (o `upsert` não passa `onConflict`).
6. **validate-login:** `login_attempts` com `failure_reason` "Bloqueado temporariamente"/"País bloqueado"/"IP ... blacklist" seguidas de `success=true` do mesmo e-mail (prova do fail-open); regras ativas em `ip_access_rules` e `geo_access_rules`.
7. **RPCs usadas pelas edges:** `has_role(_role app_role, _user_id uuid)`, `execute_nexus_protocol(vehicle_id, protocol_name)` (o que ela realmente executa), `count_prediction_breach_days(_target, _carrier)`, `persist_db_health_snapshot`, `get_health_anomalies_fast`, `get_remediation_suggestions_fast`, `get_capacity_forecast_fast(p_hours_ahead)`, `get_query_regressions_fast`, `get_carrier_performance_stats`.
8. **Tabelas tocadas pelas edges** (existência + RLS): `contract_test_logs`, `idempotency_keys`, `rate_limit_logs` (há linha `blocked=true`?), `webhook_events_processed`, `webhook_inbound_failures`, `freight_integration_mappings`, `cotacoes_multicanal`, `delivery_receipt_audit` (contar `ocr_status='not_implemented'`), `push_subscriptions` (linhas reais?), `prediction_accuracy_settings`, `user_notification_preferences`, `ai_delay_predictions`, `delay_predictions_history`, `risk_zones`, `scheduled_reports`, `freight_decisions`, `freight_selection_rules`, `tabelas_frete`, `security_events` (`event_type='new_device_login'` com `metadata->>email_sent='true'`), `password_reset_requests`, `bio_sync_telemetry`/`bio_sync_alert_rules` (vazias?), `nexus_tactical_logs`, `rte_gateway_health`, `rastreamento_historico`, `rastreamento_alertas`, `query_telemetry`, `db_health_snapshots`, `db_slo_daily`.
9. **Bitrix (DESCOMISSIONAR):** `bitrix_sync_config`, `bitrix_sync_logs`, chaves `bitrix_spa_*` em `business_rules_config` — inventário para a remoção.
10. **LGPD:** FKs que apontam para `auth.users`/`profiles` com `ON DELETE RESTRICT` (fazem `lgpd-erase-user` falhar) e tabelas com PII que a function não trata.
11. **Feature flag** `predict_delays_force_refresh` (se ligada, o WhatsApp de atraso se repete a cada 30 min).
12. **Storage:** bucket `documents` (privado?) — o OCR baixa por caminho livre.

Fora do banco (painel/CLI, não conferido aqui): lista de functions publicadas; `supabase secrets list` (se `ALLOWED_ORIGINS`, `INTERNAL_FN_SECRET`, `GOOGLE_API_KEY`, `OPENWEATHER_API_KEY`, `RESEND_API_KEY`, `VAPID_*`, `EVOLUTION_*`, webhooks HMAC existem e não são placeholder); logs das functions `notify-client-status`, `push-send` e `secure-store` para confirmar os 401/500 previstos acima.
