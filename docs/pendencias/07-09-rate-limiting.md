# 7.9 — Rate limiting em edge functions

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: PLANO:68 ✅.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (execução 2026-12-02 — ver seção abaixo)
- **Evidência (2026-11-29)**: `grep -rln "checkRateLimit|rateLimiter" supabase/functions` retorna exatamente 13 arquivos (12 importadores de `_shared/rateLimiter.ts` + o próprio `_shared/rateLimiter.ts`), confirmando as 12 funções citadas. `validate-login/index.ts:288` tem `status: 429` próprio (confirmado por leitura do bloco de lockout em torno da linha 280-295). `send-password-reset/index.ts` e `check-password-breach/index.ts`: grep por `checkRateLimit|rateLimiter|429` não encontra nada em nenhum dos dois — ambos realmente sem limite. `docs/SECURITY_AUDIT_REPORT.md:10` tem literalmente '5. **Rate Limiting:** ✅ Implementado nas Edge Functions críticas.' (confirmado por leitura). `docs/PLANO_MELHORIAS_2026.md:78` tem '✅ 7.1 Rate Limiting em Edge Functions' (confirmado por grep).
- **Falta (2026-11-29)**: Pôr checkRateLimit nas funções públicas/sensíveis que ainda não têm (send-password-reset, log-login-attempt, check-password-breach, resend-email, whatsapp-notification, new-device-alert) ou corrigir docs/SECURITY_AUDIT_REPORT.md:10 e docs/PLANO_MELHORIAS_2026.md:78 para refletir só as 13 que têm.

## Execução (2026-12-02) — RESOLVIDO

As 6 funções citadas em "Falta" passaram a limitar por IP. Usam
`checkRateLimitSafe` (`supabase/functions/_shared/rateLimiter.ts`), um invólucro
novo: se a tabela `rate_limit_logs` estiver inalcançável, ele registra o aviso e
**segue permitindo** — limitador fora do ar derrubando redefinição de senha é pior
que excesso de chamada, e a auth de cada função continua valendo.

| Função                  | Limite | Por quê esse número                              |
| ----------------------- | ------ | ------------------------------------------------ |
| `send-password-reset`   | 5/min  | Pedido de redefinição: 5 por minuto já é abuso   |
| `log-login-attempt`     | 30/min | Chamada por tentativa de login; precisa de folga |
| `check-password-breach` | 20/min | Consulta de vazamento durante o cadastro         |
| `resend-email`          | 10/min | Envio de e-mail custa dinheiro (Resend)          |
| `whatsapp-notification` | 20/min | Envio de WhatsApp custa dinheiro (Evolution)     |
| `new-device-alert`      | 10/min | Alerta de aparelho novo                          |

Resposta do bloqueio: `429` com `Retry-After: 60` e corpo genérico
(`{"error":"rate_limited"}` + texto fixo — a mensagem do limitador não entra no
corpo, por causa do contrato da etapa 178, `tests/contracts/erro-generico-varredura.spec.ts`).

`push-send` também trocou o `.catch` solto pelo mesmo invólucro.

**Verificado**: `deno test --allow-net --allow-env --allow-read --no-check supabase/functions/`
→ `107 passed | 0 failed`; `npx vitest run tests/contracts tests/fuzzing` → `589 passed`;
`deno check` nas 6 funções → 0 erro novo (as 3 de `send-password-reset` são herdadas da `main`,
conferido com `git stash`).

**Docs corrigidos no mesmo PR**: `docs/SECURITY_AUDIT_REPORT.md` e
`docs/PLANO_MELHORIAS_2026.md` agora dizem quantas funções limitam, em vez de "críticas".
