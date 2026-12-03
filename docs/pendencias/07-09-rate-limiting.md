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

## Rodada 3 (2026-12-02) — bloqueio forjado pelo corpo da requisição, e o ponto cego do IP

### O que estava aberto

`check-rate-limit` recebe `ip_address` e `endpoint` do **corpo** da requisição
(`supabase/functions/check-rate-limit/index.ts:67`) e, ao estourar o limite,
gravava `blocked = true` com esses dois valores na mesma tabela
`public.rate_limit_logs` que `_shared/rateLimiter.ts` lê para as 18 funções do
limitador compartilhado (medido: `grep -rnE 'checkRateLimit(Safe)?\(' supabase/functions/*/index.ts`
→ 18 chamadas, todas com o slug cru da função).

Enquanto a contagem estava quebrada esse insert era código morto — **0 linha com
`blocked` em 27.738**, medido no banco oficial `jvfhclubfpxrtrrazrgr` em
2026-12-02. Com o bloqueio funcionando (rodada 2) ele passou a valer: quem
alcança a função mandava o IP de **outra pessoa** e o nome de um endpoint
protegido e a prendia por 15 min em qualquer uma das 18.

Quem alcança: a função **não** está em `supabase/config.toml` (default da
plataforma) e o `requireUser` da rodada 2 (`index.ts:51`) aceita role
`authenticated` de **qualquer papel** — motorista, cliente, operador — ou
`service_role`. O único chamador no front é o painel admin
(`src/hooks/security/useSecurityEvents.ts:110-117`), e ele manda
`{action, identifier}`: não passa pela validação de `ip_address`/`endpoint`
(`index.ts:70`) e leva 400. Ou seja, nenhum uso legítimo hoje chega ao insert.

### O fix: namespace no ledger (opção (a))

`index.ts:41` define `LEDGER_PREFIX = "check-rate-limit:"`, e as 4 operações da
função em `rate_limit_logs` (consulta de bloqueio, contagem da janela e os dois
inserts) passaram a usar `check-rate-limit:<endpoint>`. O `endpoint` cru continua
no log, na resposta e na linha de `security_events` — tabela diferente, sem risco.

Por que (a) e não (b) (ignorar o `ip_address` do corpo e usar o IP da conexão):
o único IP disponível vem de `x-forwarded-for`, a ponta que o cliente controla
(ver abaixo). (b) trocaria falsificação pelo corpo por falsificação pelo header,
mantendo a mesma primitiva, e ainda quebraria o contrato da função.

Confirmado por leitura de que o `_shared` deixa de ler essa linha:
`_shared/rateLimiter.ts:69-77` (bloqueio) e `:87-93` (contagem) filtram
`.eq("endpoint", endpoint)` com o slug cru que cada função passa; valor prefixado
nunca casa. Nenhum dos 18 slugs tem `:`, e nenhuma das 27.738 linhas históricas
tem `:` no `endpoint` (medido) — o namespace não colide com nada. A coluna é
`text` sem limite de tamanho (`information_schema.columns`), então o prefixo não
estoura nada.

O contrato ficou escrito no lado que lê (`_shared/rateLimiter.ts:63-68`).

**Teste**: `supabase/functions/check-rate-limit/handler_test.ts` — "bloqueio
gravado com IP de terceiro nao prende esse IP nas funcoes do _shared": 101
chamadas à função com o IP da vítima e `endpoint: "push-send"` (slug real,
`push-send/index.ts:54`), depois a vítima chega em `push-send` pelo
`checkRateLimit` do `_shared`. Sem o fix, `allowed: false`.

### Ponto cego DOCUMENTADO e NÃO resolvido: a origem do IP

`_shared/rateLimiter.ts:36-39` usa `x-forwarded-for?.split(",")[0]` — o primeiro
elemento, que é o que o cliente escreve.

O que foi medido (`grep -rn -i 'x-forwarded-for|x-real-ip|cf-connecting-ip|true-client-ip|x-client-ip|remoteAddr'`
em `supabase/functions/` e `src/`): o repo inteiro lê IP em **dois** lugares, e
só esses dois headers — `_shared/rateLimiter.ts:37-38` e
`log-security-event/index.ts:78-79`. Nenhuma função lê header atestado pela
plataforma, nenhuma usa o `remoteAddr` que o `serve` do std expõe.

**NÃO VERIFICADO**: qual header o Supabase Edge Runtime garante. Não há como
medir daqui (exigiria requisição real de IP conhecido contra a função
implantada), e nada no repo documenta a resposta. Não há, portanto, header de IP
confiável em uso.

**Limite honesto deste controle**: o rate limit por IP é quebra-molas contra
volume ingênuo, não defesa contra abuso motivado. Quem rotaciona
`x-forwarded-for` foge da contagem. E quem escreve nesse header o IP de outra
pessoa e martela **um** endpoint do `_shared` ainda consegue prendê-la naquele
endpoint por `blockDurationMs` (15 min) — isso continua aberto, pelo header, e o
fix desta rodada não o toca: ele fecha só o caminho pelo corpo, que era pior
(qualquer usuário autenticado, qualquer um dos 18 endpoints, sem precisar
sequer forjar header). Fechar o resto depende de identificar um header de IP
atestado pela plataforma ou de passar a chavear por identidade autenticada em
vez de IP — decisão do dono, não cabe nesta rodada.
