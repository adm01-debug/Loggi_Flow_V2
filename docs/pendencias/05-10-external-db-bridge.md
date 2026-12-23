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
- **Status**: RESOLVIDO (2026-12-02) — admin obrigatório e allowlist fail-closed
- **Evidência (2026-11-29)**: Confirmado lendo supabase/functions/external-db-bridge/index.ts: :8-13 ALLOWED_TABLES/ALLOWED_RPCS/ALLOWED_OPERATORS; :128-154 valida action/table/rpcName/filtros (operador e coluna); :103-112 cria externalClient com EXTERNAL_SUPABASE_SERVICE_KEY sem checar papel; :156-171 lê o Authorization só para telemetria (userId) e no catch (:168-170) 'Continue without user ID' segue sem bloquear nada; :132 e :137 só aplicam a allowlist se ALLOWED_RPCS/ALLOWED_TABLES.length > 0 (vazio = tudo liberado). scripts/ops/set_missing_secrets.sh:58-59 confirma EXTERNAL_DB_ALLOWED_TABLES/RPCS como 'opcional'. src/hooks/index.ts:138 reexporta useExternalDbBridge e nenhum outro arquivo em src/ chama useExternalDbBridge() (grep -rn no repo todo). A function não aparece em supabase/config.toml (grep vazio), logo verify_jwt fica no default true, satisfeito pela anon key pública. Confere com git log: PR #291 (128141e) 'fix: allowlist e filtros seguros em external-db-bridge e nexus-webhook-receiver (013+014)'.
- **Falta (2026-11-29)**: 1) Exigir usuário autenticado com papel (ex.: requireRole admin) antes do createClient externo em index.ts:112; 2) negar por padrão quando EXTERNAL_DB_ALLOWED_TABLES/RPCS estiverem vazios (index.ts:132/:137) e tirar 'opcional' de set_missing_secrets.sh:58-59; 3) decisão do dono: ligar useExternalDbBridge a uma tela real ou remover function + hook. Valor real dos secrets EXTERNAL_DB_ALLOWED_* em produção: NÃO VERIFICADO (sem acesso à Management API nesta sessão).
- **Resolução (2026-12-02)** — itens 1 e 2 da ficha, os dois de segurança:
  1. **Papel admin obrigatório**: a função roda consulta privilegiada num banco de **terceiro**, com a
     service key dele. Em 2026-12-02 ela passou a exigir usuário autenticado (ficha `07-06`) e agora
     exige `requireRole(req, ["admin"])` — usuário comum não precisa de ponte para banco externo.
     O gate `_shared/edgeAuthContract.test.ts` foi atualizado: `external-db-bridge` saiu da lista de
     "exige requireUser" e entrou na de "exige papel".
  2. **Fail-closed na allowlist**: era
     `if (ALLOWED_TABLES.length > 0 && !ALLOWED_TABLES.includes(...))` — isto é, com
     `EXTERNAL_DB_ALLOWED_TABLES` **vazio, qualquer tabela** do banco externo era permitida, e o mesmo
     para `EXTERNAL_DB_ALLOWED_RPCS`. Agora lista vazia **nega** com mensagem explícita
     ("não configurado: nenhuma tabela é permitida").
- **Falta**: tirar a palavra "opcional" dessas duas variáveis em `scripts/ops/set_missing_secrets.sh` —
  elas deixaram de ser opcionais, porque sem elas a ponte não serve nada. Fica junto da próxima mexida
  no script de secrets, que é do dono.

- **Item 3 — ligado a uma tela (2026-12-17)**: `useExternalDbBridge` deixou de ser órfão. A tela
  `src/pages/admin/BancoExterno.tsx` faz consulta de **leitura** (`action: "select"`) pela ponte, com rota
  `/admin/banco-externo` (`src/lib/routes.ts`, `requiresAdmin: true`), alvo `AdminBancoExterno` em
  `src/lib/rotasComElemento.ts` e entrada "Banco Externo" em `adminItems`
  (`src/components/layout/menuSections.ts`). Estados de carregando, erro e vazio na própria tela.
  No caminho, dois defeitos do hook que nunca apareceram por falta de consumidor: ele mandava
  `operation` onde a function exige `action` (`requireEnum(body, "action", ...)`) e `filters` como objeto
  onde ela exige array de `{column, operator, value}` — qualquer chamada voltaria 422. O hook agora segue
  o contrato e expõe o `message` do corpo do erro, que `functions.invoke` resume como "non-2xx status code".
  Verificado: `npx vitest run src/pages/admin/BancoExterno.test.tsx` (5 casos, incluindo o corpo enviado e
  a mensagem de allowlist não configurada) e `npx vitest run tests/contracts` (1305 testes).
  **Ainda falta (decisão do dono)**: os secrets `EXTERNAL_DB_ALLOWED_TABLES` e `EXTERNAL_DB_ALLOWED_RPCS`.
  Enquanto estiverem vazios, a ponte é fail-closed e a tela mostra "nenhuma tabela é permitida" — correto,
  mas a tela só serve depois que o dono definir quais tabelas do banco externo podem ser lidas. O valor
  atual desses secrets em produção segue **NÃO VERIFICADO** (sem Management API nesta sessão).
