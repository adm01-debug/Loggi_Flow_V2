# 7.7 — HMAC opcional

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: Verificar cobertura.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: nexus-webhook-receiver/index.ts:36-38 chama verifyWebhookHmac(raw, signature, 'NEXUS_WEBHOOK_SECRET') incondicionalmente, com comentário 'HMAC is always enforced'. _shared/webhookSignature.ts:13-16: se o secret não existir, retorna false (fail-closed), log.error confirma. PR #296 (286805b, 'etapa 001 — HMAC do Nexus webhook sempre obrigatorio (fail-closed real)') é a correção. Os outros 3 webhooks usam o mesmo helper incondicionalmente: lalamove-webhook/index.ts:67, rodonaves-webhook/index.ts:70, carrier-webhook-receiver/index.ts:92. supabase/config.toml:29-30 confirma verify_jwt=false pro nexus-webhook-receiver (autenticação é via HMAC no código, não JWT).
