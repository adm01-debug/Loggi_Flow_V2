# 7.8 — CORS restritivo em produção

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: PLANO:71 ✅; ADR 0002.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL — as 3 funções migradas para o helper (2026-12-02); ALLOWED_ORIGINS de produção segue com o dono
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
