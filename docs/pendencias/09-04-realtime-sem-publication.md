# 9.4 — Realtime sem publication

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO no cliente (2026-12-02); publicar as 3 tabelas segue com o dono
- **Evidência (2026-11-29)**: Confirmado: origin/contexto:docs/contexto/supabase/realtime.md lista só cotacoes_multicanal, entregas, nexus_tactical_logs, notifications e risk_zones na publication supabase_realtime; nenhuma menção a coletas, audit_logs ou user_levels. Código ainda assina essas tabelas via useRealtime (hooks/data/useRealtime.tsx): AuditTrailViewer.tsx:80 ('audit_logs'), Ranking.tsx:82 ('user_levels'), Coletas.tsx:170, Index.tsx:144 e RastreamentoMotorista.tsx:80 (todas 'coletas'). supabase/migrations/20260403174014__.sql:13 tira coletas da publication (`ALTER PUBLICATION supabase_realtime DROP TABLE public.coletas`); a 20260831130000__.sql:48 só readiciona notifications, entregas, nexus_tactical_logs, cotacoes_multicanal e risk_zones — coletas nunca volta. useRealtime.tsx não tem fallback de polling: o useEffect só abre canal supabase.channel(...).on('postgres_changes',...).subscribe() com retry exponencial em erro de canal, mas não refaz a busca por timer quando a tabela simplesmente não está na publication (o canal fica 'SUBSCRIBED' sem nunca receber evento).
- **Falta (2026-11-29)**: Decidir tabela por tabela: (1) adicionar coletas, audit_logs e user_levels a supabase_realtime por migration (DDL em produção, decisão do dono) ou (2) remover as assinaturas mortas do front e trocar por refetch/polling. Nenhuma das 5 telas citadas atualiza sozinha hoje.
- **Decisão e resolução (2026-12-02)**: caminho (2) da ficha, feito de um jeito que não depende de DDL.
  - **Por que não o (1)**: a migration `20260403174014` **removeu `coletas` da publication de
    propósito** (`ALTER PUBLICATION supabase_realtime DROP TABLE public.coletas`) e a
    `20260831130000` readicionou as outras cinco sem ela. Readicionar sem saber o motivo da remoção
    (volume de eventos em `coletas` é o palpite óbvio) é mexer em produção no escuro. Fica para o dono,
    agora com o sintoma já resolvido na tela.
  - **`useRealtime` ganhou fallback de refetch**: `REALTIME_PUBLISHED_TABLES` (as 5 tabelas que estão
    na publication, medidas em `origin/contexto:docs/contexto/supabase/realtime.md`) +
    `isRealtimePublished()`. Quando a tabela **não** está publicada, o hook passa a refazer a busca a
    cada 60 s (`REALTIME_FALLBACK_POLL_MS`), **só com a aba visível**, e devolve
    `usandoPolling: true`. Tabela publicada não paga nada: o evento chega como antes.
  - **As 5 telas atualizam sozinhas de novo**: `Coletas.tsx` e `Index.tsx` já passavam `queryKey`
    (invalidação cobre). `RastreamentoMotorista.tsx`, `AuditTrailViewer.tsx` e `Ranking.tsx` só tinham
    callback de evento, então receberam `onPoll` com o mesmo `refetch` que usam no evento — opção nova
    do hook, para tela que não trabalha por `queryKey`.
  - `pollIntervalMs: 0` desliga o fallback caso alguma tela não queira.
- **Teste**: `src/hooks/data/useRealtime.test.tsx` (novo), 10 casos — tabela publicada x não publicada,
  `onPoll`, `pollIntervalMs: 0`, `enabled: false`, aba escondida e limpeza do timer no unmount.
- **Falta (do dono)**: decidir se `coletas`, `audit_logs` e `user_levels` entram na publication. Com
  elas publicadas, o fallback desliga sozinho ao atualizar `REALTIME_PUBLISHED_TABLES`.
