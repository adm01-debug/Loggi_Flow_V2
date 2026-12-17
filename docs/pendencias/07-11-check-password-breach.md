# 7.11 — check-password-breach fail-open

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (execução 2026-12-02) — 503 identificável + mensagem honesta na tela
- **Evidência (2026-11-29)**: Leitura completa de `check-password-breach/index.ts`: linhas 29-32 chamam `safeFetch(...)` (timeout+breaker herdados, confirma resolução desse ponto). Linhas 34-40: `if (!response.ok)` loga erro e devolve `200` com `{hashes: []}`, com o comentário '// fail open: sem lista, sem parecer pwned' na linha 36 — exatamente como descrito. Bloco catch (linhas 58-66) devolve `500` em erro de rede/timeout. `git log` confirma PR #289 (3373d66) 'fix: senha nunca sai do navegador na checagem de breach (etapa 007)'. `PasswordStrengthIndicator.tsx` (lido, linhas 95-134): linha 116 `if (error || !data || cancelled) return` — em erro de rede/500 a função simplesmente retorna sem marcar nada, mantendo `isPwned=false` do estado anterior; linhas 118-124 calculam `match`/`count` a partir de `data.hashes ?? []`, então uma lista vazia (fail-open) também resulta em `isPwned=false`. Confirma que erro HTTP do HIBP e erro de rede ambos deixam a senha passar como não vazada.
- **Falta (2026-11-29)**: Decisão do dono: manter fail-open ou mudar para fail-closed/aviso. Opção mínima sem bloquear o usuário: a edge devolver um erro identificável (ex. 503 com `unavailable:true`) em vez de 200 com `hashes:[]` (index.ts:34-40), e o PasswordStrengthIndicator mostrar uma mensagem de 'não foi possível verificar vazamento' em vez de simplesmente retornar (:116).

## Execução (2026-12-02) — RESOLVIDO

A opção mínima da ficha foi implementada, sem bloquear ninguém:

- `supabase/functions/check-password-breach/index.ts`: HIBP fora do ar (ou rede
  falhando) agora devolve **503** com `{ "error": "breach_check_unavailable",
"unavailable": true }` em vez de **200** com `hashes: []`. O `catch` final
  deixou de devolver a mensagem interna do erro (`INTERNAL_ERROR`).
- `src/components/auth/PasswordStrengthIndicator.tsx`: novo estado
  `checagemFalhou`. Quando a edge não responde, a tela mostra "Não foi possível
  verificar vazamentos agora. A senha continua válida, mas essa checagem não foi
  feita." — antes aparecia o aviso **verde** "Senha não encontrada em vazamentos
  conhecidos", afirmação que ninguém havia verificado.

A decisão de fail-open **continua**: a senha não é bloqueada por falha de
checagem. O que muda é a mensagem deixar de mentir.

**Verificado**: `deno check` 0 erro; `npx tsc --noEmit` limpo; `npx eslint` no
componente sem aviso novo; `npx vitest run tests/contracts` 578 passed.
