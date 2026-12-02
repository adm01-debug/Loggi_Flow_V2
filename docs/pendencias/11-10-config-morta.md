# 11.10 — tsconfig.app.json morto; bloco test: morto

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Detalhe**: vite.config.ts:101-105.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: vite.config.ts:101-112 ainda tem o bloco `test:` com `setupFiles: './tests/test-utils.tsx'` (:105); `ls tests/test-utils.tsx` -> inexistente. O Vitest real lê `vitest.config.ts` (`setupFiles: ['./src/test/setup.ts']`, :10), então aquele bloco nunca é usado. tsconfig.app.json:25 tem `strict: false`; tsconfig.json:13 tem `strict: true` e `grep references tsconfig.json` não acha nada — `npm run typecheck` (package.json:38, `tsc --noEmit`) usa o tsconfig.json raiz, não o app.json. tsconfig.app.json segue na allowlist `scripts/ci/check-root-files.mjs:51`. docs/qa/05-PROGRESSO.md:743,3036,3098 ainda citam `tsc -p tsconfig.app.json` como prova (checagem mais fraca que a da CI). `git log --oneline 99ca866..HEAD -- vite.config.ts tsconfig.app.json` vazio.
- **Falta (2026-11-29)**: Apagar o bloco `test:` de vite.config.ts:101-112. Apagar `tsconfig.app.json` e removê-lo da allowlist em scripts/ci/check-root-files.mjs:51 (ou alinhar `strict` ao tsconfig.json). Trocar as citações futuras a `tsc -p tsconfig.app.json` por `npm run typecheck`.
- **Resolução (2026-12-02)**: bloco `test:` apagado de `vite.config.ts` (o vitest lê
  `vitest.config.ts`; nenhum script do `package.json` nem workflow aponta para o `vite.config.ts`, então
  aquele bloco — com `setupFiles: './tests/test-utils.tsx'`, diferente do setup real — era config morta
  que mentia sobre o ambiente de teste).
- **Decisão sobre `tsconfig.app.json`**: **não** foi apagado, porque `scripts/maintenance/`,
  `scripts/gates/check-warning-budget.unit.mjs`, `scripts/regras_negocio/generate.py` e
  `scripts/ci/check-root-files.mjs:51` esperam o arquivo. Em vez disso foi **alinhado** ao
  `tsconfig.json` (`strict: true`, `noImplicitAny: true`, `target: ESNext`), que é o que o `npm run
typecheck` usa de verdade — some a divergência que fazia o arquivo prometer um contrato mais frouxo
  que o real.
