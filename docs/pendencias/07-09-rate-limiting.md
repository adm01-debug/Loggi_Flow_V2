# 7.9 — Rate limiting em edge functions

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: PLANO:68 ✅.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: `grep -rln "checkRateLimit|rateLimiter" supabase/functions` retorna exatamente 13 arquivos (12 importadores de `_shared/rateLimiter.ts` + o próprio `_shared/rateLimiter.ts`), confirmando as 12 funções citadas. `validate-login/index.ts:288` tem `status: 429` próprio (confirmado por leitura do bloco de lockout em torno da linha 280-295). `send-password-reset/index.ts` e `check-password-breach/index.ts`: grep por `checkRateLimit|rateLimiter|429` não encontra nada em nenhum dos dois — ambos realmente sem limite. `docs/SECURITY_AUDIT_REPORT.md:10` tem literalmente '5. **Rate Limiting:** ✅ Implementado nas Edge Functions críticas.' (confirmado por leitura). `docs/PLANO_MELHORIAS_2026.md:78` tem '✅ 7.1 Rate Limiting em Edge Functions' (confirmado por grep).
- **Falta (2026-11-29)**: Pôr checkRateLimit nas funções públicas/sensíveis que ainda não têm (send-password-reset, log-login-attempt, check-password-breach, resend-email, whatsapp-notification, new-device-alert) ou corrigir docs/SECURITY_AUDIT_REPORT.md:10 e docs/PLANO_MELHORIAS_2026.md:78 para refletir só as 13 que têm.
