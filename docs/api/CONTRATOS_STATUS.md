# Status dos contratos das edge functions

Documento gerado pela **etapa 112** do `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`.
Não edite à mão: rode `node scripts/contracts/report.mjs` (a CI reprova se o arquivo
estiver desatualizado — `--check`).

> Medido em 2026-12-27 sobre 56 funções em `supabase/functions/`.

## Resumo

| Métrica                                | Valor |
| -------------------------------------- | ----- |
| Funções                                | 56    |
| Com schema de contrato (`contract.ts`) | 14    |
| Com teste de contrato                  | 17    |
| Com `withContract` no handler          | 1     |
| Com 7+ casos de teste                  | 13    |
| Sem schema e sem teste                 | 35    |

**O que o número significa:** schema é o único lugar que define o payload aceito;
sem ele a função aceita qualquer coisa e o erro só aparece longe (no banco, na
transportadora). Teste de contrato sem schema cobre a validação usada no handler,
mas não congela o formato. O piso de 7 casos é a meta do plano e hoje é
informativo — a lacuna está listada abaixo.

## Função por função

| Função                       | Schema | Versões | Casos | `withContract` | Teste              |
| ---------------------------- | ------ | ------- | ----- | -------------- | ------------------ |
| `accuracy-meta-monitor`      | nao    | —       | 0     | nao            | —                  |
| `accuracy-weekly-digest`     | nao    | —       | 0     | nao            | —                  |
| `ai-logistics-assistant`     | nao    | —       | 0     | nao            | —                  |
| `braspress-sync`             | nao    | —       | 0     | nao            | —                  |
| `carrier-gateway`            | nao    | —       | 0     | nao            | —                  |
| `carrier-webhook-receiver`   | sim    | v1      | 7     | nao            | `contract.test.ts` |
| `check-password-breach`      | nao    | —       | 0     | nao            | —                  |
| `check-rate-limit`           | nao    | —       | 8     | nao            | `contract.test.ts` |
| `db-health-snapshot`         | nao    | —       | 0     | nao            | —                  |
| `db-health-weekly-report`    | nao    | —       | 0     | nao            | —                  |
| `db-regression-monitor`      | nao    | —       | 0     | nao            | —                  |
| `eventos-admin`              | nao    | —       | 0     | nao            | —                  |
| `eventos-despachante`        | nao    | —       | 0     | nao            | —                  |
| `eventos-inbox`              | nao    | —       | 0     | nao            | —                  |
| `evolution-whatsapp`         | sim    | v1      | 7     | nao            | `contract.test.ts` |
| `execute-protocol`           | nao    | —       | 4     | nao            | `contract.test.ts` |
| `external-db-bridge`         | nao    | —       | 0     | nao            | —                  |
| `freight-quote-for-gifts`    | sim    | —       | 0     | nao            | —                  |
| `freight-webhook-dispatch`   | sim    | v1      | 6     | nao            | `contract.test.ts` |
| `frete-final-apurar`         | nao    | —       | 0     | nao            | —                  |
| `geocode-address`            | sim    | v1      | 8     | nao            | `contract.test.ts` |
| `gerenciar-usuarios`         | sim    | v1      | 0     | sim            | —                  |
| `get-client-ip`              | nao    | —       | 0     | nao            | —                  |
| `get-weather-data`           | sim    | v1      | 0     | nao            | —                  |
| `health`                     | nao    | —       | 0     | nao            | —                  |
| `health-check`               | nao    | —       | 0     | nao            | —                  |
| `health-probe`               | nao    | —       | 0     | nao            | —                  |
| `ingest-biosync`             | sim    | v1      | 14    | nao            | `contract.test.ts` |
| `lalamove-api`               | nao    | —       | 0     | nao            | —                  |
| `lalamove-tracking`          | nao    | —       | 0     | nao            | —                  |
| `lalamove-webhook`           | sim    | v1      | 11    | nao            | `contract.test.ts` |
| `lgpd-erase-user`            | nao    | —       | 6     | nao            | `contract.test.ts` |
| `log-login-attempt`          | nao    | —       | 0     | nao            | —                  |
| `log-security-event`         | nao    | —       | 9     | nao            | `contract.test.ts` |
| `melhor-envio-api`           | nao    | —       | 0     | nao            | —                  |
| `new-device-alert`           | nao    | —       | 9     | nao            | `contract.test.ts` |
| `nexus-auto-healing`         | nao    | —       | 0     | nao            | —                  |
| `nexus-webhook-receiver`     | sim    | v1      | 11    | nao            | `contract.test.ts` |
| `normalize-freight-response` | sim    | v1      | 7     | nao            | `contract.test.ts` |
| `notify-client-status`       | nao    | —       | 0     | nao            | —                  |
| `ocr-receipt-processor`      | nao    | —       | 0     | nao            | —                  |
| `predict-delays`             | nao    | —       | 6     | nao            | `contract.test.ts` |
| `predict-delays-scheduled`   | nao    | —       | 0     | nao            | —                  |
| `push-send`                  | nao    | —       | 0     | nao            | —                  |
| `resend-email`               | nao    | —       | 0     | nao            | —                  |
| `rodonaves-api`              | nao    | —       | 0     | nao            | —                  |
| `rodonaves-webhook`          | sim    | v1      | 10    | nao            | `contract.test.ts` |
| `scheduled-reports`          | nao    | —       | 0     | nao            | —                  |
| `secure-store`               | nao    | —       | 0     | nao            | —                  |
| `send-cotacao-email`         | nao    | —       | 0     | nao            | —                  |
| `send-password-reset`        | nao    | —       | 7     | nao            | `contract.test.ts` |
| `smart-carrier-selection`    | nao    | —       | 0     | nao            | —                  |
| `sync-risk-zones`            | nao    | —       | 0     | nao            | —                  |
| `validate-login`             | nao    | —       | 0     | nao            | —                  |
| `webhook-status`             | sim    | v1      | 0     | nao            | —                  |
| `whatsapp-notification`      | sim    | v1      | 10    | nao            | `contract.test.ts` |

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
- `frete-final-apurar`
- `get-client-ip`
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

Funções com menos de 7 casos (43 de 56).
