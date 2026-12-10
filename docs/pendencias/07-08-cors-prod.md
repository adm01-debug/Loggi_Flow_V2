# 7.8 — CORS restritivo em produção

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: PLANO:71 ✅; ADR 0002.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO — allowlist apontava para dominio morto; corrigida e medida em producao (2026-12-03)
- **Evidência (2026-11-29)**: Confirmado por leitura direta: supabase/functions/_shared/cors.ts:16-21,26 — `allowedOrigins()` usa `Deno.env.get("ALLOWED_ORIGINS") || "*"`, e tanto `corsHeaders` (:26) quanto `getCorsHeaders()` (:34-36) caem em `*` quando a lista contém `*` ou está vazia. `grep -rn "Access-Control-Allow-Origin" supabase/functions/` só retorna `_shared/cors.ts` — nenhuma função escreve o header fora do helper. Os únicos 3 arquivos que ainda importam CORS de `npm:@supabase/supabase-js@2/cors` (liberando qualquer origem) são exatamente `db-health-snapshot/index.ts:1`, `db-health-weekly-report/index.ts:1` e `db-regression-monitor/index.ts:1` (grep confirma, nenhum outro). `docs/qa/05-PROGRESSO.md:257-276` lista as etapas 179-198 migrando 20 funções para `getCorsHeaders(req)` na onda 5. `scripts/ops/set_missing_secrets.sh:70` trata `ALLOWED_ORIGINS` como opcional com padrão `*`. `docs/PLANO_MELHORIAS_2026.md:81` ainda tem `✅ 7.4 CORS Restritivo em Produção` (linha confirmada por grep), com o aviso de fonte autoritativa no cabeçalho (:3). Valor real de `ALLOWED_ORIGINS` em produção: NÃO VERIFICADO (sem acesso de escrita/Management API neste MCP de auditoria somente-leitura).
- **Falta (2026-11-29)**: 1) Definir `ALLOWED_ORIGINS` nas edge functions de produção (decisão do dono sobre domínios). 2) Migrar db-health-snapshot, db-health-weekly-report e db-regression-monitor para `getCorsHeaders(req)`. 3) Opcional: trocar o padrão `*` de `_shared/cors.ts:17` para recusar quando a variável faltar.

## Execução (2026-12-02) — item 2 RESOLVIDO

As três funções importavam `corsHeaders` de `npm:@supabase/supabase-js@2/cors`,
que devolve origem curinga **fixa** e ignora `ALLOWED_ORIGINS` — medido rodando
o módulo: a origem vem `*` sempre. Agora as três resolvem a origem pelo helper
do projeto (`_shared/cors.ts`):

- `db-health-snapshot/index.ts`
- `db-health-weekly-report/index.ts`
- `db-regression-monitor/index.ts`

Nenhuma outra função usa esse import (`grep -rl "supabase-js@2/cors"`).
O contrato `tests/contracts/db-health-weekly-report-erro-provedor.spec.ts`, que
afirmava "a funcao continua sem CORS proprio", foi atualizado para o estado novo.

**Falta (do dono)**: itens 1 e 3 — definir `ALLOWED_ORIGINS` nas edge functions
de produção (quais domínios é decisão do dono) e decidir se o padrão `*` de
`_shared/cors.ts:17` passa a recusar quando a variável faltar.

## Aplicação (2026-12-03) — RESOLVIDO

O item 2 já tinha sido feito. O item 1 era **defeito em produção**, não decisão pendente do dono.

**Medição antes da correção** (HTTP real, `OPTIONS` no gateway):

| origem da requisição                                               | `access-control-allow-origin` devolvido |
| ------------------------------------------------------------------ | --------------------------------------- |
| `https://loggi-flow-v2.vercel.app` (**app em produção**, HTTP 200) | `https://logiflow-nexus.lovable.app`    |
| `https://atacante.example.com`                                     | `https://logiflow-nexus.lovable.app`    |

`ALLOWED_ORIGINS` tinha como **primeiro item** `https://logiflow-nexus.lovable.app` — o app legado do
Lovable, que hoje responde **404**. O app real não estava na lista e recebia o fallback `list[0]`, que o
navegador não casa: **toda chamada de edge function a partir do app publicado era barrada pelo CORS** nas
funções que usam `getCorsHeaders` (16 delas). Confirmado em `health-check`, `secure-store` e
`execute-protocol`, não só numa.

**Correção**: `ALLOWED_ORIGINS=https://loggi-flow-v2.vercel.app` (só o domínio vivo; o Lovable morto saiu).

**Medição depois** (mesmas requisições):

| origem                             | devolvido                          | efeito                                    |
| ---------------------------------- | ---------------------------------- | ----------------------------------------- |
| `https://loggi-flow-v2.vercel.app` | `https://loggi-flow-v2.vercel.app` | app liberado                              |
| `https://atacante.example.com`     | `https://loggi-flow-v2.vercel.app` | navegador do terceiro não casa: bloqueado |

O item 3 (padrão `*` quando a variável falta) fica de pé como endurecimento: hoje a variável está definida,
então o caminho não é alcançado. Quando o domínio próprio (fora do `vercel.app`) entrar, basta acrescentar na
mesma variável, separado por vírgula.

## Endurecimento (2026-12-10) — item 3 RESOLVIDO

`_shared/cors.ts` trocou o padrão de `allowedOrigins()`: sem `ALLOWED_ORIGINS` (ausente ou vazia) a lista
agora é `[]`, não `["*"]`. Efeito em `corsHeaders` e `getCorsHeaders()`: quando a lista está vazia, o header
`Access-Control-Allow-Origin` deixa de ser emitido (antes caía em `*`) — navegador passa a bloquear por
padrão em vez de liberar qualquer origem. Não afeta `*` explícito (quem configurar `ALLOWED_ORIGINS=*` de
propósito continua recebendo `*`) nem chamada servidor-a-servidor/cron (CORS só existe no navegador).

**Medido antes do deploy que não haveria regressão**: `curl -X OPTIONS` real contra
`health-check` em produção com `Origin: https://loggi-flow-v2.vercel.app` devolveu
`access-control-allow-origin: https://loggi-flow-v2.vercel.app` (204) — confirma que `ALLOWED_ORIGINS`
está definida hoje, então o caminho vazio (novo comportamento) não é exercitado em produção; o endurecimento
é defesa em profundidade para o dia em que a variável for removida ou esquecida num ambiente novo, não uma
mudança de comportamento atual.

## Achado colateral (mesma data) — o Auth apontava para o domínio errado

Ao medir os domínios, apareceu um problema maior que o CORS: o **`site_url` do Auth** estava em
`https://loggi-flow-v2-juca1.vercel.app/`, que responde **302 para a proteção SSO da Vercel**
(`vercel.com/sso-api?url=…`) — ou seja, não é o app publicado. O app real é
`https://loggi-flow-v2.vercel.app` (HTTP **200**), e é esse domínio que `whatsapp-notification:257`,
`send-password-reset:149` e o `emailRedirectTo` de `useAuth.tsx:205` usam.

Consequência: link de confirmação de cadastro, recuperação de senha e convite caíam num domínio que
exige login na Vercel — o usuário final não chegava ao app.

**Corrigido** (leitura de volta pela API de configuração, que é a mesma que o GoTrue lê):

```
site_url       = https://loggi-flow-v2.vercel.app/
uri_allow_list = https://loggi-flow-v2.vercel.app/, https://loggi-flow-v2.vercel.app/**,
                 https://loggi-flow-v2-juca1.vercel.app/, …/**, https://loggi-*-flow-v2-juca1.vercel.app,
                 http://localhost:8080/**, http://localhost:5173/**
```

Nada foi removido da allowlist (o `juca1` continua aceito, caso algum preview dele ainda seja usado);
acrescentaram-se o domínio vivo e o `localhost` do dev. **Não verificado por HTTP**: o GoTrue valida o
e-mail antes de resolver o redirect, e o teste real batia no limite de envio do Auth; a evidência é o valor
persistido na configuração.
