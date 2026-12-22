# Status dos contratos das edge functions

Documento gerado pela **etapa 112** do `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`.
Não edite à mão: rode `node scripts/contracts/report.mjs` (a CI reprova se o arquivo
estiver desatualizado — `--check`).

> Medido em 2026-12-22 sobre 54 funções em `supabase/functions/`.

## Resumo

| Métrica | Valor |
| --- | --- |
| Funções | 54 |
| Com schema de contrato (`contract.ts`) | 8 |
| Com teste de contrato | 16 |
| Com `withContract` no handler | 0 |
| Com 7+ casos de teste | 16 |
| Sem schema e sem teste | 37 |

**O que o número significa:** schema é o único lugar que define o payload aceito;
sem ele a função aceita qualquer coisa e o erro só aparece longe (no banco, na
transportadora). Teste de contrato sem schema cobre a validação usada no handler,
mas não congela o formato. O piso de 7 casos é a meta do plano e hoje é
informativo — a lacuna está listada abaixo.

## Função por função

| Função | Schema | Versões | Casos | `withContract` | Teste |
| --- | --- | --- | --- | --- | --- |
| `accuracy-meta-monitor` | nao | — | 0 | nao | — |
| `accuracy-weekly-digest` | nao | — | 0 | nao | — |
| `ai-logistics-assistant` | nao | — | 0 | nao | — |
| `braspress-sync` | nao | — | 0 | nao | — |
| `carrier-gateway` | nao | — | 0 | nao | — |
| `carrier-webhook-receiver` | sim | v1 | 14 | nao | `contract.test.ts` |
| `check-password-breach` | nao | — | 0 | nao | — |
| `check-rate-limit` | nao | — | 16 | nao | `contract.test.ts` |
| `db-health-snapshot` | nao | — | 0 | nao | — |
| `db-health-weekly-report` | nao | — | 0 | nao | — |
| `db-regression-monitor` | nao | — | 0 | nao | — |
| `eventos-admin` | nao | — | 0 | nao | — |
| `eventos-despachante` | nao | — | 0 | nao | — |
| `eventos-inbox` | nao | — | 0 | nao | — |
| `evolution-whatsapp` | sim | v1 | 14 | nao | `contract.test.ts` |
| `execute-protocol` | nao | — | 8 | nao | `contract.test.ts` |
| `external-db-bridge` | nao | — | 0 | nao | — |
| `freight-quote-for-gifts` | sim | — | 0 | nao | — |
| `freight-webhook-dispatch` | nao | — | 0 | nao | — |
| `frete-final-apurar` | nao | — | 0 | nao | — |
| `geocode-address` | nao | — | 12 | nao | `contract.test.ts` |
| `get-weather-data` | nao | — | 0 | nao | — |
| `health` | nao | — | 0 | nao | — |
| `health-check` | nao | — | 0 | nao | — |
| `health-probe` | nao | — | 0 | nao | — |
| `ingest-biosync` | sim | v1 | 18 | nao | `contract.test.ts` |
| `lalamove-api` | nao | — | 0 | nao | — |
| `lalamove-tracking` | nao | — | 0 | nao | — |
| `lalamove-webhook` | sim | v1 | 22 | nao | `contract.test.ts` |
| `lgpd-erase-user` | nao | — | 12 | nao | `contract.test.ts` |
| `log-login-attempt` | nao | — | 0 | nao | — |
| `log-security-event` | nao | — | 18 | nao | `contract.test.ts` |
| `melhor-envio-api` | nao | — | 0 | nao | — |
| `new-device-alert` | nao | — | 18 | nao | `contract.test.ts` |
| `nexus-auto-healing` | nao | — | 0 | nao | — |
| `nexus-webhook-receiver` | sim | v1 | 22 | nao | `contract.test.ts` |
| `normalize-freight-response` | nao | — | 12 | nao | `contract.test.ts` |
| `notify-client-status` | nao | — | 0 | nao | — |
| `ocr-receipt-processor` | nao | — | 0 | nao | — |
| `predict-delays` | nao | — | 12 | nao | `contract.test.ts` |
| `predict-delays-scheduled` | nao | — | 0 | nao | — |
| `push-send` | nao | — | 0 | nao | — |
| `resend-email` | nao | — | 0 | nao | — |
| `rodonaves-api` | nao | — | 0 | nao | — |
| `rodonaves-webhook` | sim | v1 | 20 | nao | `contract.test.ts` |
| `scheduled-reports` | nao | — | 0 | nao | — |
| `secure-store` | nao | — | 0 | nao | — |
| `send-cotacao-email` | nao | — | 0 | nao | — |
| `send-password-reset` | nao | — | 14 | nao | `contract.test.ts` |
| `smart-carrier-selection` | nao | — | 0 | nao | — |
| `sync-risk-zones` | nao | — | 0 | nao | — |
| `validate-login` | nao | — | 0 | nao | — |
| `webhook-status` | nao | — | 0 | nao | — |
| `whatsapp-notification` | sim | v1 | 18 | nao | `contract.test.ts` |

## Lacunas

Funções sem schema e sem teste de contrato (as mudanças de payload aqui passam
despercebidas até quebrar em produção):

- `accuracy-meta-monitor`
- `accuracy-weekly-digest`
- `ai-logistics-assistant`
- `braspress-sync`
- `carrier-gateway`
- `check-password-breach`
- `db-health-snapshot`
- `db-health-weekly-report`
- `db-regression-monitor`
- `eventos-admin`
- `eventos-despachante`
- `eventos-inbox`
- `external-db-bridge`
- `freight-webhook-dispatch`
- `frete-final-apurar`
- `get-weather-data`
- `health`
- `health-check`
- `health-probe`
- `lalamove-api`
- `lalamove-tracking`
- `log-login-attempt`
- `melhor-envio-api`
- `nexus-auto-healing`
- `notify-client-status`
- `ocr-receipt-processor`
- `predict-delays-scheduled`
- `push-send`
- `resend-email`
- `rodonaves-api`
- `scheduled-reports`
- `secure-store`
- `send-cotacao-email`
- `smart-carrier-selection`
- `sync-risk-zones`
- `validate-login`
- `webhook-status`

Funções com menos de 7 casos (38 de 54).
