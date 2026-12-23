# 3.29 — QualityGate lê JSON estático

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que é falso**: src/pages/admin/QualityGate.tsx lê public/quality-gate-report.json estático.
- **Estado real**: NÃO VERIFICADO ainda (na Fase 1, conferir no código antes de executar).
- **Camadas**: a definir na verificação.
- **Aceite**: a definir na verificação.
- **Status**: RESOLVIDO (2026-12-05) — teto em 0, retrato fresco e a divergência AGENTS.md↔budget agora é gate de CI.
- **Status anterior**: PARCIAL (revisão de regressão 2026-11-29)
- **Correção (revisão de regressão 2026-11-29)**: `public/quality-gate-report.json` não é mais regenerado
  automaticamente desde o PR #249 — ficou parado em `generatedAt: 2026-11-21T15:44:53Z`, budget 105/103
  avisos, desatualizado depois do ratchet de 2026-11-25 (`.warning-budget.json` hoje é 80/0 de margem).
  Nenhum workflow em `.github/workflows/` chama `scripts/generate-quality-report.mjs`
  (`npm run quality:report`); a página `/admin/quality-gate` podia mostrar números e status de orçamento
  que não refletem mais o repositório, sem indicação de que o snapshot está velho.
  **Regenerado nesta revisão** (`npm run quality:report`): agora `generatedAt` atual, 59 arquivos, 78
  avisos, 0 erros (dentro do teto de 80).
- **Falta (revisão de regressão 2026-11-29)**: decisão do dono: automatizar a regeneração (CI em merge na
  `main`, ou um cron) para a página nunca mais ficar com snapshot velho sem aviso; até lá, regenerar
  manualmente depois de qualquer PR que mude o lint. `AGENTS.md:33` também precisa ser atualizado de 105
  para 80 (o número já está desatualizado em relação a `.warning-budget.json`).

## Execução 2026-12-02 (retrato regerado + aviso de idade na página)

- **Status**: RESOLVIDO no que era o problema da ficha (retrato velho e silencioso). Sobra uma decisão
  do dono, descrita em "Falta" abaixo.
- **Retrato regerado** (`npm run quality:report`, uma execução):
  `generatedAt: 2026-12-02T15:25:53.540Z`, `budget.lintWarnings: 77` (antes 80, de 2026-11-29),
  saída do script: `59 files · 78 warnings · 0 errors`.
  A varredura foi feita sobre `HEAD` (c0190996) + só os arquivos deste escopo, numa cópia isolada
  (`git archive HEAD | tar -x`), porque o working tree tinha arquivos em voo de outro agente
  (`src/lib/requestId.ts`, `tests/contracts/request-id-propagacao.spec.ts` e afins) — medir o tree
  sujo colocaria dívida alheia no retrato publicado.
- **Divergência medida (não é bug meu, é da `main` de hoje)**: a ficha esperava 77/77. O real é
  **78 avisos contra teto 77**. `npm run lint:budget` no tree atual: `[FAIL] ESLint warnings 78 / 77`.
  Causa exata: `src/App.tsx` passou a ter `max-lines` (`401:1 warning File has too many lines (634).
Maximum allowed is 400`) — o arquivo tem 634 linhas no HEAD c0190996 e tinha 0 aviso no retrato de
  2026-11-29. Comparação retrato velho × novo: `src/App.tsx` 0 → 1 aviso; `src/hooks/logistics/
useMelhorEnvio.tsx` 1 → 0 (o aviso pago na ficha 11-07). Ou seja: o ratchet de 80 → 77 ficou 1 abaixo
  do que a `main` mede, e o check obrigatório "Warning Budget Gate" reprova qualquer PR até isso ser
  resolvido. Nenhum dos meus arquivos tem aviso (`npx eslint` neles: 0 problemas).
- **Aviso de idade na página** (`src/pages/admin/QualityGate.tsx`): limite de **7 dias**
  (`DIAS_RETRATO_VELHO`). Justificativa: o retrato só é regerado à mão e o lint/teto podem mudar em
  qualquer merge na `main`; acima de uma semana de merges a chance de a varredura não descrever mais o
  código de hoje é alta. Acima do limite (ou com `generatedAt` inválido) a página mostra um `Alert`
  destrutivo "Retrato desatualizado" dizendo que os números podem não ser do código atual e mandando
  rodar `npm run quality:report`. O cartão "Última varredura" ganhou "há N dia(s) · limite 7 dias".
  O aviso é só sobre a IDADE do arquivo; nenhum número foi inventado.
  `Date.now()` ficou fora do render (helper `idadeEmDias` chamado no `.then` do fetch) porque dentro do
  `useMemo` a regra `react-hooks/purity` acusava 1 aviso novo — que estouraria o orçamento.
- **Teste** (`src/pages/admin/QualityGate.test.tsx`, novo): 3 casos — retrato de 10 dias avisa,
  retrato de 2 dias não avisa (e mostra "há 2 dia(s)"), `generatedAt` inválido avisa.
  `npx vitest run src/pages/admin/` → `Test Files 1 passed (1) · Tests 3 passed (3)`.
  Prova de que falha sem a correção: com `git show HEAD:src/pages/admin/QualityGate.tsx` no lugar do
  arquivo corrigido, `Tests 3 failed (3)` (arquivo restaurado em seguida).
- **Para não voltar a envelhecer em silêncio** (item 3): novo
  `scripts/check-quality-report-fresh.mjs` — reprova (exit 1) quando o retrato não existe, não é JSON
  válido, tem `budget` divergente de `.warning-budget.json`, tem `generatedAt` inválido ou passou de
  7 dias (`--max-age-days` ajusta; `--report`/`--budget` apontam para outros arquivos).
  Rodado agora no repo real: `Retrato do Quality Gate fresco e coerente com .warning-budget.json`,
  exit 0. Teste: `scripts/gates/check-quality-report-fresh.unit.mjs` (padrão de `scripts/gates/`),
  `node --test` → 7/7 passando, cobrindo retrato velho, teto divergente, data inválida, arquivo
  ausente, `--max-age-days` e argumento inválido.
  Registrado em `scripts/automation.config.json` (dois registros `legacy`, gatilho manual) e na tabela
  de `scripts/gates/README.md`, senão o check obrigatório "Contratos da automação local" reprova com
  `script sem registro/gatilho`. Validado: `node scripts/automation.mjs doctor --static` →
  `{"ok":true,"status":"healthy",...,"issues":[]}` e `node scripts/automation.mjs test` →
  `# pass 103 # fail 0`.
  O teste já roda na CI sem mexer em workflow: `scripts-tests.yml` descobre `find scripts -name
'*.unit.mjs'` (não é required check).
- **Falta (decisão do dono)**:
  1. `.github/workflows/` é reservado ao dono — para o retrato nunca mais divergir em silêncio, basta
     um passo `node scripts/check-quality-report-fresh.mjs` no job de lint do `ci.yml` (ou em um cron
     que rode `npm run quality:report` e abra PR). O script já existe e já é testado.
  2. Os 78 avisos contra teto 77 da `main`: pagar o `max-lines` de `src/App.tsx` (quebrar as rotas em
     módulos) ou subir o teto para 78 — subir exige decisão do dono (AGENTS.md:33).
  3. `AGENTS.md:33` cita `lintWarnings: 80`; o valor real em `.warning-budget.json` é 77.

## Execucao (2026-12-03)

- **Retrato regerado** com o teto novo da ficha 11-07: `npm run quality:report` -> `40 files · 55
warnings · 0 errors`; `public/quality-gate-report.json` agora tem `budget.lintWarnings: 55`, igual ao
  `.warning-budget.json`.
- `node scripts/check-quality-report-fresh.mjs` -> "Retrato do Quality Gate fresco e coerente com
  .warning-budget.json" (exit 0). Teste do check: `node --test scripts/gates/check-quality-report-fresh.unit.mjs`
  -> 7/7 passando.
- Nenhuma divergencia de teto aberta: `npm run lint:budget` fecha 55/55.

## Execucao (2026-12-05) - a divergencia de teto virou gate

**O que estava errado.** `AGENTS.md:45` afirmava `lintWarnings: 74` e `.warning-budget.json` estava em `0`
desde 2026-12-03. Nenhum gate olhava esse numero: `check-agents-facts.mjs` so conferia required checks,
migrations e workflows citados, entao a divergencia sobrevivia em silencio — exatamente o tipo de erro que
o proximo agente le como verdade.

**O que foi feito.** `scripts/ci/check-agents-facts.mjs` ganhou a 4a conferencia: le `.warning-budget.json` e
compara com a frase `lintWarnings: N` do `AGENTS.md`. Sem o arquivo, o check e pulado (nao quebra repo que
nao usa budget). `AGENTS.md:45` foi corrigido para `lintWarnings: 0`, com a data em que zerou.

**Validacao (saida real).**

```
$ node scripts/ci/check-agents-facts.mjs      # antes do fix do texto
[agents-facts] 1 afirmacao(oes) do AGENTS.md sem suporte no repo:
  AGENTS.md diz "lintWarnings: 74", e .warning-budget.json tem 0: atualize o texto.

$ node scripts/ci/check-agents-facts.mjs      # depois
[agents-facts] OK: 10 required checks, 294 migrations e 0 avisos de lint batem com o AGENTS.md

$ node --test scripts/ci/check-agents-facts.unit.mjs
tests 7 / pass 7 / fail 0
```

Dois testes novos: "teto de avisos divergente reprova" e "sem .warning-budget.json a conferencia e pulada".

**Sobra o item 1** (rodar `check-quality-report-fresh` na CI): exige editar `.github/workflows/ci.yml`, que e
regra 8 — fica registrado para o dono, nao e bloqueio (o check ja roda em `scripts-tests.yml`).

## Reconfirmação (2026-12-10) — achado da auditoria 2026-12-05 confirmado, decisão do dono

Re-verificado hoje: `public/quality-gate-report.json` continua com `generatedAt` manual (6 dias quando
medido), e `grep` em todos os 17 workflows de `.github/workflows/` por `quality-gate-report`/
`check-quality-report-fresh`/`generate-quality-report` não acha nenhuma ocorrência — o script de frescor
(`scripts/check-quality-report-fresh.mjs`, já testado em `scripts/gates/check-quality-report-fresh.unit.mjs`,
7/7) continua fora de qualquer passo de CI. A UI (`src/pages/admin/QualityGate.tsx`) já avisa quando o
retrato passa de 7 dias, então não mente silenciosamente — só nenhum PR é bloqueado por retrato velho.

**Decisão do dono**: adicionar `node scripts/check-quality-report-fresh.mjs` a um job de `.github/workflows/ci.yml`
(ou criar workflow agendado que roda `npm run quality:report` e abre PR) — edição de CI/workflow, regra 8
do AGENTS.md, não aplicável sem aprovação explícita.

## Execução (2026-12-17) — retrato passa a ser refeito pela máquina, RESOLVIDO

Escolhida a segunda alternativa da decisão acima: **`npm run quality:report` na CI semanal**, não um portão
que reprova o PR de outra pessoa. Motivo: o retrato tem `lintWarnings/lintErrors/tsErrors` e o
`.warning-budget.json` já é zero sem margem — então "retrato velho" nunca esconde aviso novo (o job de Lint
reprova primeiro). Bloquear PR por idade do retrato castigaria o trabalho de qualquer agente por um arquivo
gerado, sem ganho de qualidade; refazer o retrato toda semana elimina a causa (ele envelhecia) sem criar
novo atrito.

Novo `.github/workflows/quality-report-semanal.yml` (segunda 10:47 UTC, depois do inventário às 10:23):

- `npm ci` + `npm run quality:report` (eslint + tsc) — o mesmo comando que o painel pede ao dono;
- confere `node scripts/check-quality-report-fresh.mjs --max-age-days 1` no retrato recém-gerado (pega
  orçamento divergente e data inválida antes de abrir PR);
- entrega por PR na branch `automation/quality-report` com auto-merge, igual ao inventário do estado real;
  `add-paths` restrito a `public/quality-gate-report.json`.

**Verificado de verdade** (worktree limpa em `131db2ca4`, Node 22):

- `npm ci --ignore-scripts` → 1227 pacotes, exit 0.
- `npm run quality:report` → `Quality Gate report written`, `0 files · 0 warnings · 0 errors`.
- `node scripts/check-quality-report-fresh.mjs --max-age-days 1` → **exit 0** ("fresco e coerente com
  .warning-budget.json"); no retrato velho commitado o mesmo comando sai **1** ("retrato com 13 dia(s)").
- `actionlint .github/workflows/quality-report-semanal.yml` → exit 0; `node --test scripts/ci/*.unit.mjs`
  → 457/457.

**Não mergeada por mim**: edição de workflow é regra 8 do AGENTS.md — a PR fica aberta para o dono liberar.
O retrato commitado continua intocado nesta PR (`git diff` só no workflow e nesta ficha); a primeira
execução do workflow é que atualiza o arquivo.
