# ADR 0016: um só Voltar por viewport

## Status

Accepted — 06/12/2026 (etapa 021 do `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md`)

## Context

Antes das etapas 022/023/028 existiam **quatro** controles de "voltar" na mesma tela e dois atalhos de teclado:

1. `Header.tsx` — ícone `ArrowLeft` no topo (desktop e mobile).
2. `MainLayout.tsx:95` — `<PageBackButton className="md:flex" />` na barra de breadcrumbs. A classe
   `md:flex` não esconde no mobile: o componente devolve um `<motion.div>`, que não é `flex`, e o `md:flex`
   só aplica a partir de `md`. Resultado: **dois botões visíveis no desktop** (header + breadcrumb).
3. `MobileBottomNav.tsx:140` — slot fixo que vira "Início" na raiz.
4. Gesto de borda (`useTouchGestures`), que somava ao atalho de teclado.

A etapa 022 trocou o critério `window.history.length > 2` pela pilha interna do app (`goBack` do provider).
A etapa 023 removeu o segundo listener de Alt+seta. Faltava **decidir onde o botão fica** — sem isso, a
posição muda a cada tela e o usuário reaprende o mesmo gesto.

## Decision

- **Desktop (`md` para cima):** o Voltar mora **só no `Header`**. Sempre visível, desabilitado apenas na raiz
  (`canGoBack === false` quando a pilha tem uma entrada e a rota é `/`). Tooltip e `aria-label` dizem o
  destino ("Voltar para Envios").
- **Mobile (abaixo de `md`):** o Voltar mora **só no slot fixo da `MobileBottomNav`** (esquerda, vira
  "Início" na raiz). O ícone do `Header` fica escondido no mobile — voltar é gesto de polegar, perto da borda
  inferior.
- **Nunca dois no mesmo viewport.** `PageBackButton` sai da barra de breadcrumbs do `MainLayout`; quem quiser
  um Voltar numa subpágina usa o do `Header` ou a seta do navegador.
- **Gesto nativo** (swipe da borda) continua como atalho de poder no mobile, chamando o mesmo `goBack` —
  nunca um segundo caminho que leve a outro lugar.

## Consequences

- Um lugar por viewport: o usuário sempre sabe onde clicar.
- `PageBackButton` continua existindo para telas fora do `MainLayout` (ex.: fluxo de autenticação), mas
  **não** no layout principal.
- Testes que contavam dois botões (header + breadcrumb) precisam contar um só por viewport.
- O atalho Alt+← usa o mesmo `goBack` do provider, então teclado, botão e gesto levam ao mesmo destino.