# 3.20 — DashboardCotacoes "Simular Resposta WA" insere dado falso

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que é falso**: botão "Simular Resposta WA" (`src/pages/DashboardCotacoes.tsx:280-330`)
  insere uma cotação `status:"pendente"` com transportadora fixa e texto fixo em
  `cotacoes_multicanal` — dado de teste misturado com dado real; listagem mostra `[Simulado]`
  em log vazio, e `toast("Retentativa disparada!")` sem ação (`.tsx:625-631`).
- **Estado real**: PARCIAL — a inserção grava na tabela real (dado poluído), mas nada é "resposta
  de gateway".
- **Camadas**: front (`DashboardCotacoes.tsx`).
- **Raio de impacto**: `CotacaoMultiCanal` (3.19), listagem de cotações.
- **Aceite**: remover botão/simulação; se UX de retentativa existir, implementar call à função
  real (`nexus-webhook-receiver`/gateway) ou remover.
- **Status**: CONCLUÍDO em 2026-11-20 via PR #226 (commit `e4392b7d`).
- **Resolução**: botão "Simular Resposta WA" removido (inseria linha fake em tabela real de
  produção com transportadora_id hardcoded). "Forçar Retentativa" agora incrementa `retry_count`
  e anexa ação em `workflow_logs` via `updateCotacao` (colunas já existentes) em vez de só toast.
  Empty-state de logs não diz mais "[Simulado]".
- **Evidência**: `npm run typecheck` limpo; eslint 0 erros; PR mergeada sem bloqueio.

## Execução (2026-12-10) — "Forçar Retentativa" continuava sem reenviar nada

A re-auditoria de 2026-12-05 achou que o PR #226 trocou o toast fake por uma escrita real em
`workflow_logs`/`retry_count` (dado honesto, não poluído), mas o botão continuava se chamando "Forçar
Retentativa" sem forçar retentativa nenhuma: `grep -rln "retry_count" supabase/functions/`
só acha a migration que cria a coluna — nenhuma edge function, cron ou trigger lê `retry_count` para agir.
`nexus-webhook-receiver` (sugerido como candidato na ficha original) é um **receptor** de webhook de
transportadora, não um disparador de reenvio — não serve para isso sem construir uma função nova de envio
de verdade, que é decisão de arquitetura/integração do dono, fora do escopo de uma correção de honestidade
de UI.

**Feito:** o rótulo e o texto do log passaram a dizer o que acontece de fato — "Registrar Acompanhamento",
ação `nota_acompanhamento_manual`, detalhe "Operador registrou acompanhamento manual (nenhum reenvio
automático à transportadora)". A escrita em `retry_count`/`workflow_logs` não mudou — continua sendo uma
nota de auditoria legítima, só que sem fingir que disparou algo.

**Verificado**: `npx tsc --noEmit` e `npx eslint src/pages/DashboardCotacoes.tsx` limpos; nenhum teste
referenciava o rótulo ou o texto antigos.

**Falta (decisão do dono):** se um reenvio automático de verdade for prioridade, é feature nova —
precisa de uma função que chame a API/webhook de saída da transportadora específica da cotação, com
idempotência e tratamento de erro; não dá para fazer sem saber qual integração cada transportadora usa.

**Status**: RESOLVIDO (2026-12-10) no que é honestidade de UI; reenvio automático real é decisão separada.
