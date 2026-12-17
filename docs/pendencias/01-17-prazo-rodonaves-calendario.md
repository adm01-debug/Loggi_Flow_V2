# 1.17 — Prazo Rodonaves no calendário logístico

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Documentado como pronto (2.3 ✅).
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO no documento (2026-12-02); gravar o prazo = decisão do dono
- **Evidência (2026-11-29)**: docs/PLANO_MELHORIAS_2026.md:26 ainda diz '✅ 2.3 Rodonaves — Prazo Integrado ao Calendário (via `getDeadline` mutation)'. O banner da :3 (#210) é genérico, e o #330 também mexeu no arquivo sem tocar a :26. No código, getDeadline só é chamado em src/components/freight/RodonavesQuotation.tsx:44 (handleDeadline, botão da tela de cotação). A mutation é src/hooks/logistics/useRodonavesTracking.tsx:223 ('deadline', exposta na :363) e o resultado fica só no cache do React Query. A edge supabase/functions/rodonaves-api/index.ts:934-939 e :1691-1699 só repassa para /api/v1/busca-prazo e não grava nada. Nenhuma edge escreve previsao_entrega: ela só é lida em scheduled-reports, whatsapp-notification e ai-logistics-assistant. src/hooks/logistics/useLogisticsCalendar.tsx lê coletas.data_prevista_coleta (:39), entregas.previsao_entrega (:107) e transportadoras (:183). Correção de detalhe: o calendário mudou depois de 99ca866, nos PRs #394, #395 e #396 (teto de 500 e recorte do mês no servidor), mas nenhum deles trouxe o prazo da Rodonaves.
- **Falta (2026-11-29)**: Há dois caminhos. (a) Gravar o prazo devolvido pela Rodonaves, por exemplo preenchendo entregas.previsao_entrega ao despachar por RTE, ou numa coluna nova com migration, para que useLogisticsCalendar.tsx o mostre. (b) Trocar o ✅ de docs/PLANO_MELHORIAS_2026.md:26 por 'não implementado: o prazo só é consultado na tela de cotação (RodonavesQuotation.tsx:44) e não vai para o calendário'.
- **Decisão (2026-12-02)**: caminho (b) da ficha. `docs/PLANO_MELHORIAS_2026.md:26` trocou o ✅ por ⚠️ e
  passou a dizer o que acontece: a mutation `getDeadline` existe e é usada na tela de cotação
  (`RodonavesQuotation.tsx:44`), mas o prazo não é gravado em nenhuma coluna, então
  `useLogisticsCalendar.tsx` não tem o que mostrar.
- **Falta (do dono)**: o caminho (a) — gravar o prazo. Preencher `entregas.previsao_entrega` ao despachar
  por RTE é mudança de regra de negócio (passa a existir previsão onde hoje não existe, e o painel de
  OTIF compara contra ela); coluna nova é migration em produção. Precisa da sua decisão sobre qual das
  duas.
