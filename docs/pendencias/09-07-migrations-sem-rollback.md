# 9.7 — Migrations sem rollback (down)

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO — convencao, gate de CI e baseline das historicas (2026-12-03)
- **Evidência (2026-11-29)**: supabase/rollbacks/ tem exatamente 11 arquivos, todos de 2026-11-24 a 2026-11-26 (listados e contados por `ls`). supabase/migrations/ tem 272 arquivos (`ls | wc -l`). PRs confirmados por git log --oneline --all: #417 (dc3aa71, maquina de estados), #544 (b0323be, remove tabelas mortas) e #552 (23cd682, crash UI), batendo com os 3 exemplos da ficha. docs/qa/05-PROGRESSO.md linhas 4039-5438 relatam rollback testado em transação revertida (begin/rollback) para várias dessas migrations. grep por 'rollback' em docs/agentes/ não retornou nada e não há gate em scripts/ci/ com 'rollback' no nome — confirma ausência de convenção documentada e de gate de CI. Migrations 20260711* a 20261121* seguem sem arquivo correspondente em supabase/rollbacks/; nas de 2026-11-21 a 2026-11-26 listadas por `ls`, confirmei que 20261121153649_user_panel_preferences, 20261125093000_webhook_inbound_failures, 20261125183109_storage_ocorrencias_e_grants_anon e 20261126120000/130000/140000/150000/160000 não têm rollback correspondente (as de 20261126170000 em diante têm).
- **Falta (2026-11-29)**: Igual à ficha: (1) documentar a convenção em docs/agentes/banco.md, (2) criar gate de CI que exija rollback para migration nova, (3) decidir se as migrations recentes sem rollback (as 8 citadas) ganham um. As 244 históricas (anteriores a 2026-11-24) não fazem sentido reverter.
- **Resolução parcial (2026-12-02)** — item (1) da ficha: `docs/agentes/banco.md` ganhou a seção
  **"Rollback de migration — convenção"**, que fixa o formato (mesmo timestamp, prefixo `rollback_`, em
  `supabase/rollbacks/`), diz que a reversão é aplicada **pelo mesmo** `aplicar-migration.yml` (não
  existe reversão automática), exige que migration destrutiva declare no topo o que **não** volta, e
  registra que as 244 migrations anteriores a 2026-11-24 não ganham rollback de propósito — são
  histórico já aplicado e revertê-las hoje quebraria o schema em uso.
  A migration criada nesta sessão já segue a convenção
  (`20261202120000_streak_por_auth_uid.sql` + rollback).
- **Falta (do dono)**: item (2) — gate de CI exigindo rollback para migration nova (mexe em workflow) e
  item (3) — decidir se as 8 migrations recentes sem rollback ganham um.

## Aplicação (2026-12-03) — RESOLVIDO

- **Item (1)** — convenção documentada em `docs/agentes/banco.md` (feito em 2026-12-02).
- **Item (2)** — gate de CI criado: `scripts/ci/check-rollbacks.mjs`, exposto como
  `npm run validate:rollbacks` e ligado como passo **"Validate Rollbacks (migration com rollback)"** no
  `ci-nexus.yml` (o workflow com os outros `validate:*`). Reprova migration cujo `<timestamp>` não tem
  `supabase/rollbacks/<timestamp>_rollback_*.sql`. `actionlint` no workflow: exit 0.
- **Item (3)** — decidido: as anteriores ao gate **não** ganham rollback. O conjunto está em
  `scripts/ci/rollbacks-baseline.json` (262 migrations, congeladas), para o gate valer só do dia do merge
  em diante. Arquivo de baseline só encolhe; o próprio gate avisa se uma entrada apontar para arquivo que
  não existe mais.

**Verificado localmente:**

```
npm run validate:rollbacks
[rollbacks] OK: 285 migrations, 24 rollbacks, 262 isentas no baseline, 0 sem rollback.

npx vitest run tests/contracts/ci-rollbacks.spec.ts
✓ 4 tests passed
```

Os 4 testes cobrem o que importa: migration nova sem rollback reprova; com rollback do mesmo timestamp
passa; rollback de **outro** timestamp não isenta; baseline isenta só o que está declarado.
