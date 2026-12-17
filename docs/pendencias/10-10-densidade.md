# 10.10 — Densidade compacta/confortável

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**: INVENTARIO:87.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Confirmado por leitura direta: src/features/preferences/hooks/useUserPreferences.ts:79-80 grava `--ui-padding` e `--base-font-size`. `grep -rn 'base-font-size' src/` só retorna essa própria linha de escrita (:80) — nenhum CSS/componente lê a variável. `--ui-padding` só é consumida em src/index.css:193-194 (`.p-4` e `.md:p-6`). src/hooks/common/useDensity.ts:27-28 grava `--table-padding` e `--density-font-size`, lidas de fato por src/components/ui/table.tsx:40, :147 e :179; mas `grep -rn 'useDensity' src/` só acha a própria definição (:6) e o reexport em src/hooks/index.ts:23 — nenhum componente chama o hook, então as tabelas nunca recebem valor diferente do fallback hardcoded (1rem/0.875rem). PreferencePanel (que seleciona a densidade) é montado em src/pages/Configuracoes.tsx:373, confirmado. docs/INVENTARIO_FUNCIONALIDADES.md:95 ainda promete 'densidades Compact/Comfortable'. `git log -- src/hooks/common/useDensity.ts src/features/preferences/hooks/useUserPreferences.ts docs/INVENTARIO_FUNCIONALIDADES.md` não mostra nenhum commit desde a auditoria de 2026-11-20 tocando esses arquivos.
- **Falta (2026-11-29)**: Fazer a preferência mudar de fato a tela: ou (a) consumir --base-font-size em algum seletor real (ex.: font-size do body em src/index.css), ou (b) fazer useUserPreferences.ts:79-80 gravar também --table-padding e --density-font-size, com o que as tabelas (table.tsx) passam a respeitar a escolha e o hook morto src/hooks/common/useDensity.ts deve ser removido. Alternativa: corrigir docs/INVENTARIO_FUNCIONALIDADES.md:95 para não prometer densidade funcional.
- **Resolução (2026-12-02)**: caminho (b) da ficha — a preferência passou a mudar a tela de verdade.
  - `src/features/preferences/densityTokens.ts` (novo): fonte única dos tokens
    (`densityTokens`/`densityCssVars`), com as **3** variáveis que o CSS realmente lê:
    `--ui-padding` (`src/index.css:193-194`), `--table-padding` e `--density-font-size`
    (`src/components/ui/table.tsx:40,147,179`).
  - `useUserPreferences.ts` passou a escrever as 3 (antes escrevia `--ui-padding` e
    `--base-font-size`, esta última sem nenhum leitor). Resultado: escolher Compacta/Confortável em
    Configurações → Personalização agora aperta ou folga as tabelas, não só o `.p-4`.
  - `src/hooks/common/useDensity.ts` **removido** (e o reexport em `src/hooks/index.ts`): era a segunda
    fonte de verdade da densidade, com `useLocalStorage('ui-density')` próprio e **nenhum consumidor** —
    quem mandava era o `useUserPreferences`. Mantê-lo deixaria dois lugares gravando as mesmas
    variáveis CSS com estados independentes.
  - `docs/INVENTARIO_FUNCIONALIDADES.md:95` não precisou de correção: a promessa "densidades
    Compact/Comfortable" passou a ser verdade.
  - Teste: `src/features/preferences/densityTokens.test.ts`, 5 casos (inclui densidade desconhecida e a
    invariante de `--ui-padding` == `--table-padding`).
