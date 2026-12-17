# 3.22 — MapaRotas time travel

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que era falso**: `src/pages/MapaRotas.tsx:266-285,71,157-172` posições históricas inventadas (time travel) e último sync inventado.
- **Correção (PR #242)**: markers usam lat/lng reais da rota, removida interpolação temporal do histórico e último sync inventado; slider temporal segue filtrando apenas logs reais.
- **Verificação**: `tsc --noEmit` 0 erros, `eslint` 0 erros, CI verde, merge em `main` (0f32426a), deploy de produção confirmado.
- **Status**: CONCLUÍDO (2026-11-21)

## Execução (2026-12-10) — achado da auditoria 2026-12-05, PARCIALMENTE RESOLVIDO

A reauditoria de 2026-12-05 encontrou duas regressões nesta mesma tela, uma já fechada:

- **"sync falso `:76`" — RESOLVIDO** (mesma causa raiz da ficha 03-13: `lastSync`/`isLiveData` congelados
  em `useState`). Corrigido junto com 03-13 — `lastSync` agora vem de `deliveryRoutes.dataUpdatedAt`,
  `isLiveData` agora é `timeTravelValue === 100`.
- **"`isAnomaly: p.order % 5 === 0` (`MapaRotas.tsx:314`)" — AINDA ABERTO**: o marcador de anomalia no
  mapa continua sendo um índice par/ímpar na lista, sem relação com velocidade, atraso ou desvio de rota
  reais. Corrigir exige decidir o que conta como "anomalia" no domínio do negócio (critério de atraso?
  desvio de geolocalização? parada anormal?) — não é um fix mecânico de 1 linha como o do sync, fica para
  uma tarefa própria.
