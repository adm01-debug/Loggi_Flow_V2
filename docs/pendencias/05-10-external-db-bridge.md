# 5.10 — Banco externo (external-db-bridge) parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — PR #291 (`128141e`) adicionou allowlist de tabela/RPC e validação de
  operador/coluna dos filtros (`supabase/functions/external-db-bridge/index.ts:8-13` e `:128-154`), mas a
  auth continua opcional: `:156-171` só lê o `Authorization` para telemetria (`userId`) e segue sem usuário
  se falhar (`:169` "Continue without user ID"); não há `requireRole`/`getUser` obrigatório antes do
  `createClient` externo com `EXTERNAL_SUPABASE_SERVICE_KEY` (`:103-112`). A allowlist só vale se o secret
  existir — `ALLOWED_TABLES.length > 0 && ...` (`:137`) e `ALLOWED_RPCS.length > 0 && ...` (`:132`): vazio
  libera tudo —, e `scripts/ops/set_missing_secrets.sh:58-59` marca
  `EXTERNAL_DB_ALLOWED_TABLES`/`EXTERNAL_DB_ALLOWED_RPCS` como "opcional". A function não está em
  `supabase/config.toml` (`verify_jwt` padrão = `true`, que a anon key pública satisfaz). O hook
  `src/hooks/integrations/useExternalDbBridge.tsx:10` só é reexportado em `src/hooks/index.ts:138` e
  nenhuma tela chama `useExternalDbBridge()`. Valor real dos secrets `EXTERNAL_DB_ALLOWED_*` em produção:
  NÃO VERIFICADO.
  **Falta**: 1) exigir usuário autenticado com papel (`requireRole admin`) antes de `:112`; 2) negar por
  padrão quando `EXTERNAL_DB_ALLOWED_TABLES`/`RPCS` estiverem vazios (`:132`/`:137`) e tirar o "opcional" de
  `set_missing_secrets.sh:58-59`; 3) decisão do dono: ligar `useExternalDbBridge` a uma tela ou remover
  function + hook.
- **Status**: 2026-11-29 (reauditoria independente, confere com a classificação anterior) — PARCIAL:
  allowlist e filtros seguros entraram (PR #291), mas auth segue opcional, allowlist vazia libera tudo e o
  hook não é usado por nenhuma tela.
