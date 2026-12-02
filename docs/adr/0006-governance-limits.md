# ADR 0006: Governança de Código e Limites de Complexidade

## Status

Aceito

## Contexto

O projeto LogiFlow atingiu uma escala de mais de 69.000 linhas de código e 447 arquivos. Manter a legibilidade e a manutenibilidade torna-se um desafio exponencial à medida que a base de código cresce. Arquivos muito grandes (god objects) tendem a acumular responsabilidades excessivas, dificultando testes unitários e refatorações.

## Decisão

Limites de complexidade e tamanho via ESLint e análise estática. **O que é cobrado hoje, medido em
2026-12-02** (revisão da pendência `docs/pendencias/11-06-max-lines.md`):

1. **Limite de Linhas:** 400 linhas por arquivo TS/TSX — `"max-lines": ["warn", 400]`
   (`eslint.config.js:67`). É **aviso**, dentro do orçamento de `.warning-budget.json`, não erro; 67
   arquivos legados suprimem a regra com `eslint-disable`. Arquivo novo deve nascer abaixo de 400
   linhas; decompor os legados é trabalho em aberto, não requisito de merge.
2. **Dependências Circulares:** proibição total, por `madge`
   (`npm run check-circular` → 0 ciclo em 2026-12-02). Ainda **não** roda na CI: a inclusão no
   workflow depende do dono (`docs/pendencias/11-05-deps-circulares.md`).
3. **Complexidade Cognitiva:** 15 pontos — `"sonarjs/cognitive-complexity": ["warn", 15]`
   (`eslint.config.js:66`), também aviso, com 13 supressões em arquivos legados.

## Consequências

- **Positivas:** Código mais modular, facilidade de manutenção, melhor separação de interesses (SoC), e builds mais rápidos devido ao melhor tree-shaking.
- **Negativas:** Necessidade de criar mais arquivos e pastas para decompor lógica complexa.
