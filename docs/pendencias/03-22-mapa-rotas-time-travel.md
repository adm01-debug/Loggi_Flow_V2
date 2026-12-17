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
- **"`isAnomaly: p.order % 5 === 0` (`MapaRotas.tsx:314`)" — RESOLVIDO (2026-12-17)**: o marcador de
  anomalia no mapa não é mais um índice par/ímpar na lista. `src/pages/MapaRotas.tsx:319` agora é
  `isAnomaly: p.status === "ocorrencia"`, com o comentário explicativo em `:317` — o mapa sinaliza o que
  o próprio domínio já marca como ocorrência, em vez de inventar um padrão. Conferido por leitura direta
  do arquivo em 2026-12-17 (o número de linha da ficha antiga, 314, mudou por causa dos fixes do sync).
