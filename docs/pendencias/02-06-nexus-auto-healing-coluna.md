# 2.6 — nexus-auto-healing usa data_coleta_efetiva (inexistente)

- **Problema**: coluna real é `data_efetiva_coleta`; o auto-healing referencia
  `data_coleta_efetiva` → healing não toca coletas.
- **Fix**: renomear para coluna real em supabase/functions/nexus-auto-healing/index.ts.
- **Status**: resolvido
- **Verificado**: fix em main via #211 (merged 2026-11-20).
  - `nexus-auto-healing/index.ts:54,60,67`: usa `data_efetiva_coleta` (coluna real —
    criada em `20251215123841_69fdc13e...sql:55`, presente em
    `src/components/coletas/types.ts:20`, `PickupDetailsDialog.tsx:83,94`,
    `Relatorios.tsx:87`, `useKPIBenchmark.tsx:60`, types gerados `:1346,1379,1412`).
  - `data_coleta_efetiva` só existe como alias de export em `useExport.tsx:257` (coluna de planilha).
  - typecheck/eslint/build verdes na PR.

## Achado da auditoria exaustiva de 2026-12-05 — data fabricada em lote

A auditoria de 2026-12-05 (`B_fichas_pendencias.md:97`) marcou esta ficha ERRADO: a coluna está certa,
mas `nexus-auto-healing/index.ts:37-43` gravava `data_entrega_efetiva = updated_at` (e o equivalente em
`coletas`) para **qualquer** registro `entregue`/`coletada` sem data — `updated_at` é "a última vez que
alguém tocou a linha", não "quando ela ficou entregue". Uma correção de endereço feita mês depois
empurrava a data de entrega para o dia da correção. Consumido em KPI/OTIF
(`useKPIBenchmark.tsx`, `useExecutiveMetrics.tsx`).

**Corrigido (2026-12-09)**: a function agora busca em `audit_logs` (etapa 024, trigger
`entregas_audita_status`/`coletas_audita_status`, em produção desde 2026-12-07) a linha mais recente em
que o `status` virou `entregue`/`coletada` e usa o `created_at` **daquela** linha — o instante real da
mudança, não da última edição qualquer. Sem linha de auditoria (registro de antes de 2026-12-07, ou
status trocado fora do fluxo normal de `UPDATE`), cai no `updated_at` como antes — pior fonte, mas só
usada quando não há nada melhor, e o log de reparo (`system_integrity_logs`) agora registra qual das
duas fontes foi usada. PR: `claude/fix-nexus-auto-healing-data-fabricada-*`.

- **Status**: RESOLVIDO (2026-12-09)

## Execução (2026-12-10) — último resíduo da reauditoria: sem autenticação

A reauditoria de 2026-12-05 também achou que a função não tinha nenhuma guarda
de autenticação (ficha 07-06/06-06) — só checava o método (`POST`), aceitando
qualquer portador da `anon key` (pública): a função não está em
`supabase/config.toml`, então o `verify_jwt` da plataforma aceita a anon key.
Os outros dois resíduos daquela reauditoria (data fabricada, heartbeat falso)
já estavam corrigidos pelo PR #914, acima.

**Corrigido**: guarda `requireInternalSecret` (o cron de `20261203200000` já
manda `x-internal-secret`) ou `requireUser` (qualquer usuário autenticado) —
não `service_role` como em `db-health-snapshot`, porque `RealtimeStatus.tsx:43`
chama esta function direto do app, com a sessão de qualquer usuário logado
(botão "Quick Audit" no `Header.tsx`), sem papel especial.

**Verificado**: `npx tsc --noEmit` (0 erros); `npm run validate:no-console` (OK,
164 arquivos); `npx vitest run` — 470 arquivos / 3864 testes, 0 falhas (inclui
`tests/contracts/cors-onda5.spec.ts`, ajustado de 4→5 respostas pelo novo guard,
e `tests/contracts/erro-generico-varredura.spec.ts`, inalterado — a mensagem de
erro genérico não mudou). `deno test` NÃO VERIFICADO — binário `deno` ausente
neste sandbox; o smoke test `index_test.ts` já tolera `status < 500`, que o
novo 401 satisfaz.

- **Status**: RESOLVIDO (2026-12-10)
