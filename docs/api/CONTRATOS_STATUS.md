# Status dos contratos das edge functions

Documento gerado pela **etapa 112** do `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`.
Não edite à mão: rode `node scripts/contracts/report.mjs` (a CI reprova se o arquivo
estiver desatualizado — `--check`).

> Medido em 2026-12-29 sobre 56 funções em `supabase/functions/`.

## Resumo

| Métrica                                | Valor |
| -------------------------------------- | ----- |
| Funções                                | 56    |
| Com schema de contrato (`contract.ts`) | 41    |
| Com teste de contrato                  | 35    |
| Com `withContract` no handler          | 1     |
| Com 7+ casos de teste                  | 29    |
| Sem schema e sem teste                 | 15    |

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
| `ai-logistics-assistant`     | sim    | v1      | 4     | nao            | `contract.test.ts` |
| `braspress-sync`             | sim    | v1      | 0     | nao            | —                  |
| `carrier-gateway`            | sim    | v1      | 9     | nao            | `contract.test.ts` |
| `carrier-webhook-receiver`   | sim    | v1      | 7     | nao            | `contract.test.ts` |
| `check-password-breach`      | sim    | v1      | 7     | nao            | `contract.test.ts` |
| `check-rate-limit`           | sim    | v1      | 11    | nao            | `contract.test.ts` |
| `db-health-snapshot`         | nao    | —       | 0     | nao            | —                  |
| `db-health-weekly-report`    | nao    | —       | 0     | nao            | —                  |
| `db-regression-monitor`      | nao    | —       | 0     | nao            | —                  |
| `eventos-admin`              | nao    | —       | 0     | nao            | —                  |
| `eventos-despachante`        | nao    | —       | 0     | nao            | —                  |
| `eventos-inbox`              | nao    | —       | 0     | nao            | —                  |
| `evolution-whatsapp`         | sim    | v1      | 7     | nao            | `contract.test.ts` |
| `execute-protocol`           | sim    | v1      | 6     | nao            | `contract.test.ts` |
| `external-db-bridge`         | sim    | v1      | 13    | nao            | `contract.test.ts` |
| `freight-quote-for-gifts`    | sim    | v1      | 5     | nao            | `contract.test.ts` |
| `freight-webhook-dispatch`   | sim    | v1      | 6     | nao            | `contract.test.ts` |
| `frete-final-apurar`         | sim    | v1      | 7     | nao            | `contract.test.ts` |
| `geocode-address`            | sim    | v1      | 8     | nao            | `contract.test.ts` |
| `gerenciar-usuarios`         | sim    | v1      | 0     | sim            | —                  |
| `get-client-ip`              | nao    | —       | 0     | nao            | —                  |
| `get-weather-data`           | sim    | v1      | 0     | nao            | —                  |
| `health`                     | nao    | —       | 0     | nao            | —                  |
| `health-check`               | nao    | —       | 0     | nao            | —                  |
| `health-probe`               | nao    | —       | 0     | nao            | —                  |
| `ingest-biosync`             | sim    | v1      | 14    | nao            | `contract.test.ts` |
| `lalamove-api`               | sim    | v1      | 6     | nao            | `contract.test.ts` |
| `lalamove-tracking`          | sim    | v1      | 8     | nao            | `contract.test.ts` |
| `lalamove-webhook`           | sim    | v1      | 11    | nao            | `contract.test.ts` |
| `lgpd-erase-user`            | sim    | v1      | 8     | nao            | `contract.test.ts` |
| `log-login-attempt`          | sim    | v1      | 9     | nao            | `contract.test.ts` |
| `log-security-event`         | sim    | v1      | 14    | nao            | `contract.test.ts` |
| `melhor-envio-api`           | sim    | v1      | 9     | nao            | `contract.test.ts` |
| `new-device-alert`           | sim    | v1      | 14    | nao            | `contract.test.ts` |
| `nexus-auto-healing`         | nao    | —       | 0     | nao            | —                  |
| `nexus-webhook-receiver`     | sim    | v1      | 11    | nao            | `contract.test.ts` |
| `normalize-freight-response` | sim    | v1      | 7     | nao            | `contract.test.ts` |
| `notify-client-status`       | sim    | v1      | 10    | nao            | `contract.test.ts` |
| `ocr-receipt-processor`      | sim    | v1      | 8     | nao            | `contract.test.ts` |
| `predict-delays`             | sim    | v1      | 8     | nao            | `contract.test.ts` |
| `predict-delays-scheduled`   | nao    | —       | 0     | nao            | —                  |
| `push-send`                  | sim    | v1      | 0     | nao            | —                  |
| `resend-email`               | sim    | v1      | 12    | nao            | `contract.test.ts` |
| `rodonaves-api`              | sim    | v1      | 8     | nao            | `contract.test.ts` |
| `rodonaves-webhook`          | sim    | v1      | 10    | nao            | `contract.test.ts` |
| `scheduled-reports`          | sim    | v1      | 12    | nao            | `contract.test.ts` |
| `secure-store`               | sim    | v1      | 12    | nao            | `contract.test.ts` |
| `send-cotacao-email`         | sim    | v1      | 0     | nao            | —                  |
| `send-password-reset`        | sim    | v1      | 14    | nao            | `contract.test.ts` |
| `smart-carrier-selection`    | sim    | v1      | 10    | nao            | `contract.test.ts` |
| `sync-risk-zones`            | nao    | —       | 0     | nao            | —                  |
| `validate-login`             | sim    | v1      | 4     | nao            | `contract.test.ts` |
| `webhook-status`             | sim    | v1      | 0     | nao            | —                  |
| `whatsapp-notification`      | sim    | v1      | 10    | nao            | `contract.test.ts` |

## Lacunas

Funções sem schema e sem teste de contrato (as mudanças de payload aqui passam
despercebidas até quebrar em produção):

- `accuracy-meta-monitor`
- `accuracy-weekly-digest`
- `db-health-snapshot`
- `db-health-weekly-report`
- `db-regression-monitor`
- `eventos-admin`
- `eventos-despachante`
- `eventos-inbox`
- `get-client-ip`
- `health`
- `health-check`
- `health-probe`
- `nexus-auto-healing`
- `predict-delays-scheduled`
- `sync-risk-zones`

Funções com menos de 7 casos (27 de 56).
