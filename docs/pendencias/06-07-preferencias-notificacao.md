# 6.7 — Preferências de notificação

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: Configuração central.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO na exibição (2026-12-02); triggers do banco = DDL do dono
- **Evidência (2026-11-29)**: src/hooks/notifications/useNotificationPreferences.tsx (lido linhas 140-195): shouldShowNotification (150), shouldShowBrowserNotification (171) e shouldSendEmailNotification (180) existem e são retornadas pelo hook, mas grep em todo src e supabase/functions não acha nenhum chamador fora do próprio arquivo. No snapshot ao vivo (origin/contexto), os 6 triggers notify_coleta_atrasada, notify_conquista_desbloqueada, notify_entrega_atrasada, notify_entrega_concluida, notify_frete_interno_concluido e notify_ocorrencia_registrada (lidos por completo) não citam 'user_notification_preferences' em nenhuma linha. Os únicos dois leitores reais da tabela são supabase/functions/predict-delays/index.ts:327-332 (filtra por notifications_whatsapp + notifications_sla) e supabase/functions/normalize-freight-response/index.ts:173-176 (filtra por notifications_whatsapp). Os PRs posteriores que tocaram Configuracoes.tsx (#264 'conecta aba security', #256 'liga botões sem handler') não tocam a lógica de filtro de preferências — são sobre MFA/sessão e handlers de botão desconexos.
- **Falta (2026-11-29)**: Igual à ficha: fazer os 6 triggers notify_* (DDL em produção, decisão do dono) ou o front chamarem os 3 filtros no ponto de exibição/envio, ou remover os filtros mortos e avisar na UI que as opções só valem para SLA e WhatsApp.
- **Resolução (2026-12-02)**: a terceira saída da ficha, mas **melhor que ela** — em vez de só avisar que
  as opções não valem, os filtros passaram a valer no ponto de exibição.
  `useNotificationPreferences` já devolvia `shouldShowNotification`, `shouldShowBrowserNotification` e
  `shouldSendEmailNotification`, e **nenhum dos três tinha chamador**: desligar uma categoria em
  Configurações → Notificações não mudava nada na tela. Agora `UserNotificationCenter` filtra a lista
  **e a contagem do sino** por `shouldShowNotification`, então a escolha do usuário tem efeito
  imediato no que ele vê.
- **Falta (do dono)**: os 6 triggers `notify_*` do banco continuam **gravando** a notificação sem
  consultar `user_notification_preferences` — ou seja, a linha é criada e o front deixa de exibir. Para
  não gerar a notificação na origem (e não mandar e-mail), os triggers precisam ler a tabela, que é DDL
  em produção.
