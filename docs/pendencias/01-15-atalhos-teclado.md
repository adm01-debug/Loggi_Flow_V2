# 1.15 — Atalhos de teclado

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: G+D, G+C; 10 atalhos globais + modal Shift+?.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Em src/hooks/common/useKeyboardShortcuts.ts:30-61, useKeyboardShortcut compara uma tecla e os modificadores dentro de um único keydown, então não existe sequência G+D ou G+C. useGlobalShortcuts (linhas 63-79, montado em src/App.tsx:112) registra 5 atalhos: Alt+←, Alt+→, Alt+H, Alt+N e Alt+P. Com o Ctrl+K, a lista shortcutsList (linhas 12-19) soma 6, não 10. KeyboardShortcutsHelp, montado em src/components/layout/MainLayout.tsx:124, abre com Ctrl/Cmd+/ (src/components/common/KeyboardShortcutsHelp.tsx:33), não com Shift+?. KEYBOARD_SHORTCUTS (src/lib/constants.ts:143-150, com help '?' + shift) só é reexportado em src/lib/index.ts:70 e não tem consumidor. grep não acha nenhum handler de '?' nem de 'g' em src/. Os documentos continuam prometendo: docs/INVENTARIO_FUNCIONALIDADES.md:94 ('sequências de teclado (G+D, G+C)') e docs/PLANO_MELHORIAS_2026.md:60 ('✅ 5.2 ... 10 atalhos globais + `Shift+?` modal'). git log 99ca866..HEAD não tem commit que mexa no hook ou no modal.
- **Falta (2026-11-29)**: Escolher um de dois caminhos. (a) Implementar as sequências G+D/G+C e o Shift+? em useKeyboardShortcuts.ts e KeyboardShortcutsHelp.tsx. (b) Corrigir docs/INVENTARIO_FUNCIONALIDADES.md:94 e docs/PLANO_MELHORIAS_2026.md:60 para o que existe hoje: 6 atalhos com Alt/Ctrl e modal no Ctrl+/. Nos dois casos, usar ou remover a constante sem uso KEYBOARD_SHORTCUTS (src/lib/constants.ts:143).
- **Resolução (2026-12-02)**: caminho (a) da ficha — as sequências foram implementadas, e no caminho um
  segundo problema (maior) apareceu e foi corrigido.
  1. **`useKeySequence`** (novo, em `src/hooks/common/useKeyboardShortcuts.ts`): sequência de duas
     teclas no estilo Gmail, com janela de 1,5 s, que **desarma** com modificador pressionado
     (Ctrl/Alt/Meta) e **ignora quem está digitando** (input, textarea, select, contenteditable) — sem
     isso, um atalho de letra isolada roubaria a tecla de quem escreve.
     `useGlobalShortcuts` registra **G+D → `/`** e **G+C → `/coletas`**.
  2. **Shift+?** passou a abrir o modal de ajuda (além do Ctrl+/ que já existia), também sem roubar a
     tecla de quem digita.
  3. **O modal anunciava 13 atalhos e 5 não existiam** — Ctrl+B (toggle sidebar), Ctrl+N (novo
     registro), Ctrl+S (salvar), Ctrl+E (exportar) e Delete (excluir selecionados) não têm handler
     nenhum no código. Agora o modal lê `GLOBAL_SHORTCUTS`, **fonte única** que fica junto do registro
     dos handlers; entrar na lista exige ter handler.
  4. A constante morta **`KEYBOARD_SHORTCUTS`** (`src/lib/constants.ts`) foi **removida** com seu
     reexport em `src/lib/index.ts`: não tinha consumidor e descrevia atalhos inexistentes (Alt+D,
     Alt+C, Alt+E, Alt+S). O mesmo valeu para o `shortcutsList`, substituído por `GLOBAL_SHORTCUTS`.
  5. `docs/INVENTARIO_FUNCIONALIDADES.md` passou a listar o conjunto real.
- **Teste**: `src/hooks/common/useKeyboardShortcuts.test.tsx`, 11 casos — inclui tempo limite estourado,
  tecla sem ação, prefixo com Ctrl, foco em input e a asserção de que o modal não anuncia Ctrl+B/Ctrl+S/
  Delete.
