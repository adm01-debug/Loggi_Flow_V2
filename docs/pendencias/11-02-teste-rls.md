# 11.2 — test:rls passa sem testar

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: tests/security/rls-access.spec.ts:25-35 faz beforeAll com fetch e AbortSignal.timeout(4000) setando `online`; ctx.skip() aparece exatamente em :71, :82 e :93 quando !online. tests/security/integrations-access.spec.ts tem o mesmo probe (:23-33) com ctx.skip() em :37, :51, :64, :77 e :106 (loop de endpoints). package.json:23 confirma `test:rls` = `vitest run tests/security/rls-access.spec.ts tests/security/integrations-access.spec.ts`, sem nenhuma checagem de contagem de skips. .github/workflows/ci-nexus.yml:63-64 roda `npm run test:rls` como passo comum (não há `continue-on-error` nem verificação pós-passo). `git log 99ca866..HEAD` para os 2 specs + ci-nexus.yml mostra só commits de #223/#398/#430/#468/#469, nenhum deles altera a lógica de skip nem adiciona um gate de 'supabase inalcançável deve reprovar'.
- **Falta (2026-11-29)**: Fazer o passo reprovar quando o Supabase estiver inalcançável em CI (ex.: `expect(online).toBe(true)` num teste de pré-condição sob `process.env.CI`, ou falhar o step quando `skipped > 0`); mudança restrita aos 2 specs, sem tocar no workflow.
- **Resolução (2026-12-02)**: os 2 specs ganharam um teste de **pré-condição**: com
  `process.env.CI` definido, Supabase inalcançável **reprova** (`expect(online).toBe(true)`); fora da
  CI continua pulando, para não travar quem roda offline. Antes, runner sem acesso ao Supabase pulava
  os 11 + 8 testes e o passo `npm run test:rls` passava verde sem ter verificado nada — gate de
  segurança que não gateava.
- **Conferido que não vai deixar a CI vermelha**: no log do run 46794368256 (job 143164655360) os dois
  specs **rodaram de fato** (`rls-access.spec.ts (11 tests)`, `integrations-access.spec.ts (8 tests)`),
  ou seja, o Supabase é alcançável do GitHub Actions. Simulei o contrário localmente com `CI=1` e sem
  acesso: as 2 pré-condições reprovam como esperado.
- Mudança restrita aos 2 specs, sem tocar no workflow.
